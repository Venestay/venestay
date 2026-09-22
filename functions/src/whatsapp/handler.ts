import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';
import { db } from '../config/db';
import {
  SanitizedIncomingMessage,
  WhatsAppSessionDoc,
  WhatsAppStep,
  WhatsAppCapacityKey,
  BotStepResponse,
} from './types';
import { searchListingsService, lookupBookingByPhoneService } from './services';
import { buildListingCardResponse, buildBookingCardResponse } from './messages';
import {
  buildMainMenuInteractive,
  buildStep1DatesInteractive,
  buildStep2CapacityInteractive,
  buildStep3PriceInteractive,
  buildStep4ResultInteractive,
} from './interactive';

const COLLECTION_NAME = 'whatsapp_sessions';
const TTL_HOURS = 24;

/**
 * Normaliza texto de entrada eliminando acentos, espacios extra y convirtiendo a minúsculas.
 */
function normalizeInput(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Obtiene o inicializa la sesión de WhatsApp del usuario con control de TTL.
 */
export async function getOrCreateSession(
  phoneNumber: string,
  senderName: string
): Promise<{ session: WhatsAppSessionDoc; isNewOrExpired: boolean }> {
  const docRef = db.collection(COLLECTION_NAME).doc(phoneNumber);
  const snapshot = await docRef.get();

  const now = admin.firestore.Timestamp.now();
  const nowMs = Date.now();
  const expiresAt = admin.firestore.Timestamp.fromDate(
    new Date(nowMs + TTL_HOURS * 60 * 60 * 1000)
  );

  if (!snapshot.exists) {
    const newSession: WhatsAppSessionDoc = {
      phoneNumber,
      senderName,
      currentStep: 'MAIN_MENU',
      city: 'Lechería',
      criteria: {},
      lastInteractionAt: now,
      expiresAt,
    };
    await docRef.set(newSession);
    return { session: newSession, isNewOrExpired: true };
  }

  const data = snapshot.data() as WhatsAppSessionDoc;
  let expiresAtMs = 0;
  if (data.expiresAt) {
    const rawExp = data.expiresAt as unknown;
    if (typeof (rawExp as { toDate?: () => Date }).toDate === 'function') {
      expiresAtMs = (rawExp as { toDate: () => Date }).toDate().getTime();
    } else if (typeof (rawExp as { _seconds?: number })._seconds === 'number') {
      expiresAtMs = (rawExp as { _seconds: number })._seconds * 1000;
    } else {
      expiresAtMs = new Date(rawExp as string).getTime();
    }
  }
  const isExpired = !expiresAtMs || expiresAtMs < nowMs;

  if (isExpired) {
    const refreshedSession: WhatsAppSessionDoc = {
      phoneNumber,
      senderName: senderName || data.senderName,
      currentStep: 'MAIN_MENU',
      city: 'Lechería',
      criteria: {},
      lastInteractionAt: now,
      expiresAt,
    };
    await docRef.set(refreshedSession);
    return { session: refreshedSession, isNewOrExpired: true };
  }

  // Sesión activa existente: actualizar última interacción y extender TTL
  const updatedSession: WhatsAppSessionDoc = {
    ...data,
    senderName: senderName || data.senderName,
    lastInteractionAt: now,
    expiresAt,
  };
  await docRef.update({
    senderName: updatedSession.senderName,
    lastInteractionAt: now,
    expiresAt,
  });

  return { session: updatedSession, isNewOrExpired: false };
}

/**
 * Actualiza el estado y los criterios de la sesión en Firestore.
 */
export async function updateSessionStep(
  phoneNumber: string,
  nextStep: WhatsAppStep,
  criteriaUpdates?: Partial<WhatsAppSessionDoc['criteria']> | null
): Promise<void> {
  const docRef = db.collection(COLLECTION_NAME).doc(phoneNumber);
  const now = admin.firestore.Timestamp.now();
  const expiresAt = admin.firestore.Timestamp.fromDate(
    new Date(Date.now() + TTL_HOURS * 60 * 60 * 1000)
  );

  const updates: Record<string, unknown> = {
    currentStep: nextStep,
    lastInteractionAt: now,
    expiresAt,
  };

  if (criteriaUpdates === null) {
    updates.criteria = {};
  } else if (criteriaUpdates) {
    for (const [key, value] of Object.entries(criteriaUpdates)) {
      updates[`criteria.${key}`] = value;
    }
  }

  await docRef.update(updates);
}

/**
 * Generador de textos de pantalla para cada estado.
 */
export function getStepMessage(
  step: WhatsAppStep,
  session: WhatsAppSessionDoc,
  customParam?: string
): string {
  switch (step) {
    case 'MAIN_MENU':
      return (
        `👋 ¡Hola${session.senderName ? ` ${session.senderName}` : ''}! Bienvenido al asistente oficial de *VeneStay*.\n\n` +
        `📍 Actualmente contamos con propiedades disponibles y verificadas en *Lechería, Anzoátegui*.\n\n` +
        `¿En qué podemos ayudarte el día de hoy?\n\n` +
        `1️⃣ 🏖️ *Consultar Disponibilidad (Lechería)*\n` +
        `2️⃣ 📅 *Consultar Estado de Mi Reserva*\n` +
        `3️⃣ 👤 *Hablar con un Asesor*\n\n` +
        `_Responde con el número (1, 2 o 3)_`
      );

    case 'STEP_1_DATES':
      return (
        `📅 *Paso 1 de 3: Fechas de Estadía*\n` +
        `¿Para qué fechas buscas alojamiento en Lechería?\n\n` +
        `1️⃣ 🏖️ *Este fin de semana* (Próximos días)\n` +
        `2️⃣ 🗓️ *Próxima semana* (3 a 5 noches)\n` +
        `3️⃣ 🌴 *Próximo mes / Fechas flexibles*\n\n` +
        `_Selecciona una opción (1, 2 o 3) o escribe 0 para Menú_`
      );

    case 'STEP_2_CAPACITY':
      return (
        `👥 *Paso 2 de 3: Capacidad del Apartamento*\n` +
        `¿Para cuántas personas buscas alojamiento en Lechería?\n\n` +
        `1️⃣ 👤 *De 1 a 2 Personas* (Pareja / Individual)\n` +
        `2️⃣ 👨‍👩‍👧 *De 3 a 4 Personas* (Familia pequeña)\n` +
        `3️⃣ 🎉 *De 5 a 8 Personas* (Grupo / Familiar)\n\n` +
        `_Responde con 1, 2, 3 o el número de huéspedes (Escribe 0 para Menú)_`
      );

    case 'STEP_3_PRICE': {
      const cap = session.criteria.capacityKey || '1-2';
      const capLabels: Record<string, string> = {
        '1-2': '1 a 2 Personas (Pareja / Individual)',
        '3-4': '3 a 4 Personas (Familia pequeña)',
        '5-8': '5 a 8 Personas (Grupo / Familiar)',
      };
      const label = capLabels[cap] || '1 a 2 Personas';

      if (cap === '1-2') {
        return (
          `✅ *Capacidad: ${label}* en Lechería.\n\n` +
          `💵 *Paso 3 de 3: Rango de Precios*\n` +
          `Elige el presupuesto por noche que más se ajuste a tu viaje:\n\n` +
          `1️⃣ 🏷️ *$50 - $65 USD / noche*\n` +
          `2️⃣ 🏷️ *$70 - $95 USD / noche*\n` +
          `3️⃣ 🏷️ *$100 - $140 USD / noche*\n\n` +
          `_Responde 1, 2 o 3 (o escribe 0 para volver al Menú)_`
        );
      }
      if (cap === '3-4') {
        return (
          `✅ *Capacidad: ${label}* en Lechería.\n\n` +
          `💵 *Paso 3 de 3: Rango de Precios*\n` +
          `Elige el presupuesto por noche que más se ajuste a tu viaje:\n\n` +
          `1️⃣ 🏷️ *$50 - $70 USD / noche*\n` +
          `2️⃣ 🏷️ *$75 - $95 USD / noche*\n` +
          `3️⃣ 🏷️ *$100 - $140 USD / noche*\n\n` +
          `_Responde 1, 2 o 3 (o escribe 0 para volver al Menú)_`
        );
      }
      return (
        `✅ *Capacidad: ${label}* en Lechería.\n\n` +
        `💵 *Paso 3 de 3: Rango de Precios*\n` +
        `Elige el presupuesto por noche que más se ajuste a tu viaje:\n\n` +
        `1️⃣ 🏷️ *$65 - $95 USD / noche*\n` +
        `2️⃣ 🏷️ *$100 - $150 USD / noche*\n` +
        `3️⃣ 🏷️ *$160 - $300 USD / noche*\n\n` +
        `_Responde 1, 2 o 3 (o escribe 0 para volver al Menú)_`
      );
    }

    case 'STEP_4_RESULT_AND_URL':
      return (
        `🎯 *Esta es la propiedad disponible que coincide con tu búsqueda:*\n\n` +
        `${customParam || 'Preparando la mejor opción para ti...'}\n\n` +
        `────────────────────\n` +
        `¿Te gustaría hacer algo más?\n` +
        `1️⃣ 🏖️ *Nueva Consulta en Lechería*\n` +
        `2️⃣ 👤 *Hablar con un Asesor*\n` +
        `3️⃣ 🏠 *Menú Principal (Home)*`
      );

    case 'LOOKUP_BOOKING':
      return (
        `📅 *Consulta de Estado de Reserva*\n\n` +
        `Por favor escribe aquí el *código de referencia* de tu reserva (ejemplo: *REF: cKIWPiVZ* o *cKIWPiVZ*):\n\n` +
        `📩 *¿Dónde encontrar tu código?*\n` +
        `• Te lo enviamos a tu *correo electrónico* al concretar tu reserva (busca el correo de confirmación de VeneStay).\n` +
        `• También puedes consultarlo en la web dentro de tu cuenta en la sección *Mis Viajes*.\n\n` +
        `💡 _Si no tienes el código a la mano, responde 'ASESOR' para ubicar tu reserva con un agente, o escribe 0 para Menú._`
      );

    case 'HUMAN_AGENT':
      return (
        `🛎️ *Atención Personalizada - Soporte VeneStay en Lechería*\n\n` +
        `Nuestro equipo de soporte humano está listo para atenderte directamente:\n\n` +
        `👤 *Asesor de Guardia:* Equipo VeneStay Lechería\n` +
        `📱 *WhatsApp:* +58 424-8680233\n\n` +
        `👉 *Toca el enlace para chatear directamente por WhatsApp:*\n` +
        `https://wa.me/584248680233?text=Hola%2C%20vengo%20del%20asistente%20VeneStay%20en%20Lecher%C3%ADa%20y%20deseo%20atenci%C3%B3n%20con%20un%20asesor\n\n` +
        `────────────────────\n` +
        `1️⃣ 🏠 *Volver al Menú Principal*`
      );
  }
}

/**
 * Procesa el mensaje entrante mediante la máquina de estados.
 */
export async function processWhatsAppMessage(
  incoming: SanitizedIncomingMessage
): Promise<BotStepResponse> {
  const { phoneNumber, body, senderName } = incoming;
  const rawClean = normalizeInput(body);

  // 1. Cargar o crear sesión con control de TTL
  const { session, isNewOrExpired } = await getOrCreateSession(phoneNumber, senderName);

  functions.logger.info('Procesando mensaje de sesión', {
    phoneNumber,
    currentStep: session.currentStep,
    input: rawClean,
    isNewOrExpired,
  });

  // Si es sesión nueva o expirada y no envió un comando directo, enviar Menú Principal
  if (isNewOrExpired && !['1', '2', '3', 'menu', 'hola', 'inicio'].includes(rawClean)) {
    return {
      nextStep: 'MAIN_MENU',
      textMessage: getStepMessage('MAIN_MENU', session),
      interactive: buildMainMenuInteractive(session.senderName || ''),
    };
  }

  // 2. Parser de Comandos Globales (prioridad alta)
  if (
    ['menu', 'hola', 'inicio', 'start', '0', 'btn_menu', 'cancelar', 'salir'].includes(rawClean) ||
    rawClean === 'menu principal'
  ) {
    await updateSessionStep(phoneNumber, 'MAIN_MENU', null);
    session.currentStep = 'MAIN_MENU';
    session.criteria = {};
    return {
      nextStep: 'MAIN_MENU',
      textMessage: getStepMessage('MAIN_MENU', session),
      interactive: buildMainMenuInteractive(session.senderName || ''),
    };
  }

  if (
    rawClean === 'btn_booking' ||
    rawClean.includes('reserva') ||
    rawClean.includes('ref:') ||
    rawClean.startsWith('ref') ||
    rawClean.includes('#ven') ||
    rawClean.includes('ven-')
  ) {
    const isJustBookingCommand =
      ['reserva', 'mi reserva', 'consultar reserva', 'ver reserva', 'btn_booking'].includes(rawClean);

    const codeMatch = !isJustBookingCommand
      ? (rawClean.match(/(?:ref:?\s*|#\s*)([a-zA-Z0-9]{4,20})/i) ||
         rawClean.match(/(?:ven-?|#ven-?)(\d{3,8}|[a-z0-9]{4,8})/i))
      : null;

    if (codeMatch && codeMatch[1]) {
      const bookingCode = codeMatch[1];
      const bookingResult = await lookupBookingByPhoneService(phoneNumber, bookingCode);
      return buildBookingCardResponse(bookingResult);
    }

    await updateSessionStep(phoneNumber, 'LOOKUP_BOOKING');
    session.currentStep = 'LOOKUP_BOOKING';
    return {
      nextStep: 'LOOKUP_BOOKING',
      textMessage: getStepMessage('LOOKUP_BOOKING', session),
    };
  }

  if (
    rawClean === 'btn_agent' ||
    rawClean.includes('asesor') ||
    rawClean.includes('humano') ||
    rawClean.includes('soporte') ||
    rawClean.includes('ayuda') ||
    rawClean.includes('help') ||
    rawClean.includes('agente')
  ) {
    await updateSessionStep(phoneNumber, 'HUMAN_AGENT');
    session.currentStep = 'HUMAN_AGENT';
    return {
      nextStep: 'HUMAN_AGENT',
      textMessage: getStepMessage('HUMAN_AGENT', session),
    };
  }

  if (
    rawClean === 'btn_availability' ||
    rawClean.includes('disponib') ||
    rawClean.includes('alquilar') ||
    rawClean.includes('buscar') ||
    rawClean.includes('hospedaje')
  ) {
    await updateSessionStep(phoneNumber, 'STEP_1_DATES');
    session.currentStep = 'STEP_1_DATES';
    return {
      nextStep: 'STEP_1_DATES',
      textMessage: getStepMessage('STEP_1_DATES', session),
      interactive: buildStep1DatesInteractive(),
    };
  }

  // 3. Máquina de Estados según currentStep
  switch (session.currentStep) {
    case 'MAIN_MENU': {
      if (rawClean === '1' || rawClean.includes('disponib') || rawClean === 'fechas') {
        await updateSessionStep(phoneNumber, 'STEP_1_DATES');
        session.currentStep = 'STEP_1_DATES';
        return {
          nextStep: 'STEP_1_DATES',
          textMessage: getStepMessage('STEP_1_DATES', session),
          interactive: buildStep1DatesInteractive(),
        };
      }
      if (rawClean === '2' || rawClean.includes('reserva')) {
        await updateSessionStep(phoneNumber, 'LOOKUP_BOOKING');
        session.currentStep = 'LOOKUP_BOOKING';
        return {
          nextStep: 'LOOKUP_BOOKING',
          textMessage: getStepMessage('LOOKUP_BOOKING', session),
        };
      }
      if (rawClean === '3' || rawClean.includes('asesor')) {
        await updateSessionStep(phoneNumber, 'HUMAN_AGENT');
        session.currentStep = 'HUMAN_AGENT';
        return {
          nextStep: 'HUMAN_AGENT',
          textMessage: getStepMessage('HUMAN_AGENT', session),
        };
      }

      // Fallback amigable → devuelve el menú con botones interactivos
      return {
        nextStep: 'MAIN_MENU',
        textMessage:
          `❓ Opción no reconocida. Por favor selecciona una de las opciones:\n\n` +
          getStepMessage('MAIN_MENU', session),
        interactive: buildMainMenuInteractive(session.senderName || ''),
      };
    }

    case 'STEP_1_DATES': {
      let dateKey: 'this_weekend' | 'next_week' | 'next_month' | 'flexible' | 'custom' = 'flexible';
      let dateLabel = 'Fechas flexibles';

      if (rawClean === '1' || rawClean.includes('fin de semana') || rawClean.includes('weekend') || rawClean === 'date_weekend') {
        dateKey = 'this_weekend';
        dateLabel = 'Este fin de semana';
      } else if (rawClean === '2' || rawClean.includes('proxima semana') || rawClean.includes('semana') || rawClean === 'date_next_week') {
        dateKey = 'next_week';
        dateLabel = 'Próxima semana';
      } else if (rawClean === '3' || rawClean.includes('flexible') || rawClean.includes('mes') || rawClean === 'date_flexible') {
        dateKey = 'flexible';
        dateLabel = 'Próximo mes / Fechas flexibles';
      } else if (rawClean === '4' || rawClean === 'date_custom' || /\d{1,2}[/-]\d{1,2}/.test(rawClean)) {
        // Compatibilidad defensiva: mapear a fechas flexibles para clientes con plantilla en caché
        dateKey = 'flexible';
        dateLabel = 'Próximo mes / Fechas flexibles';
      } else {
        return {
          nextStep: 'STEP_1_DATES',
          textMessage:
            `❓ ¿Para qué fechas buscas hospedaje?\n\n` +
            getStepMessage('STEP_1_DATES', session),
          interactive: buildStep1DatesInteractive(),
        };
      }

      await updateSessionStep(phoneNumber, 'STEP_2_CAPACITY', {
        dateRangeKey: dateKey,
        dateLabel,
      });
      session.currentStep = 'STEP_2_CAPACITY';
      session.criteria.dateRangeKey = dateKey;
      session.criteria.dateLabel = dateLabel;

      return {
        nextStep: 'STEP_2_CAPACITY',
        textMessage: getStepMessage('STEP_2_CAPACITY', session),
        interactive: buildStep2CapacityInteractive(),
      };
    }

    case 'STEP_2_CAPACITY': {
      let selectedCap: WhatsAppCapacityKey | null = null;

      if (
        rawClean === '1' ||
        rawClean === 'cap_1_2' ||
        rawClean.includes('1 a 2') ||
        rawClean.includes('1-2') ||
        rawClean.includes('1 persona') ||
        rawClean.includes('2 personas') ||
        rawClean.includes('pareja') ||
        rawClean.includes('individual')
      ) {
        selectedCap = '1-2';
      } else if (
        rawClean === '2' ||
        rawClean === 'cap_3_4' ||
        rawClean.includes('3 a 4') ||
        rawClean.includes('3-4') ||
        rawClean.includes('3 personas') ||
        rawClean.includes('4 personas') ||
        rawClean.includes('familia')
      ) {
        selectedCap = '3-4';
      } else if (
        rawClean === '3' ||
        rawClean === 'cap_5_8' ||
        rawClean.includes('5 a 8') ||
        rawClean.includes('5-8') ||
        rawClean.includes('5 personas') ||
        rawClean.includes('6 personas') ||
        rawClean.includes('7 personas') ||
        rawClean.includes('8 personas') ||
        rawClean.includes('grupo') ||
        ['5', '6', '7', '8'].includes(rawClean)
      ) {
        selectedCap = '5-8';
      }

      if (selectedCap) {
        await updateSessionStep(phoneNumber, 'STEP_3_PRICE', { capacityKey: selectedCap });
        session.currentStep = 'STEP_3_PRICE';
        session.criteria.capacityKey = selectedCap;
        return {
          nextStep: 'STEP_3_PRICE',
          textMessage: getStepMessage('STEP_3_PRICE', session),
          interactive: buildStep3PriceInteractive(selectedCap),
        };
      }

      return {
        nextStep: 'STEP_2_CAPACITY',
        textMessage:
          `❓ ¿Para cuántos huéspedes necesitas el hospedaje?\n\n` +
          getStepMessage('STEP_2_CAPACITY', session),
        interactive: buildStep2CapacityInteractive(),
      };
    }

    case 'STEP_3_PRICE': {
      const cap = session.criteria.capacityKey || '1-2';
      let selectedRange = '';

      if (cap === '1-2') {
        if (
          rawClean === '1' ||
          rawClean === 'price_1_eco' ||
          rawClean.includes('50') ||
          rawClean.includes('65') ||
          rawClean.includes('40') ||
          rawClean.includes('casco') ||
          rawClean.includes('economico')
        ) {
          selectedRange = 'price_1_eco';
        } else if (
          rawClean === '2' ||
          rawClean === 'price_1_mid' ||
          rawClean.includes('70') ||
          rawClean.includes('95') ||
          rawClean.includes('60') ||
          rawClean.includes('80') ||
          rawClean.includes('mar') ||
          rawClean.includes('mansa') ||
          rawClean.includes('frente')
        ) {
          selectedRange = 'price_1_mid';
        } else if (
          rawClean === '3' ||
          rawClean === 'price_1_high' ||
          rawClean.includes('100') ||
          rawClean.includes('140')
        ) {
          selectedRange = 'price_1_high';
        }
      } else if (cap === '3-4') {
        if (
          rawClean === '1' ||
          rawClean === 'price_2_eco' ||
          rawClean.includes('50') ||
          rawClean.includes('70')
        ) {
          selectedRange = 'price_2_eco';
        } else if (
          rawClean === '2' ||
          rawClean === 'price_2_mid' ||
          rawClean.includes('75') ||
          rawClean.includes('95') ||
          rawClean.includes('bahia') ||
          rawClean.includes('puerto')
        ) {
          selectedRange = 'price_2_mid';
        } else if (
          rawClean === '3' ||
          rawClean === 'price_2_high' ||
          rawClean === 'price_2_lux' ||
          rawClean.includes('100') ||
          rawClean.includes('140') ||
          rawClean.includes('130') ||
          rawClean.includes('morro') ||
          rawClean.includes('lux') ||
          rawClean.includes('lujo')
        ) {
          selectedRange = 'price_2_high';
        }
      } else {
        if (
          rawClean === '1' ||
          rawClean === 'price_3_eco' ||
          rawClean.includes('65') ||
          rawClean.includes('95')
        ) {
          selectedRange = 'price_3_eco';
        } else if (
          rawClean === '2' ||
          rawClean === 'price_3_mid' ||
          rawClean.includes('100') ||
          rawClean.includes('150') ||
          rawClean.includes('130') ||
          rawClean.includes('muelle') ||
          rawClean.includes('canales') ||
          rawClean.includes('privado')
        ) {
          selectedRange = 'price_3_mid';
        } else if (
          rawClean === '3' ||
          rawClean === 'price_3_high' ||
          rawClean.includes('160') ||
          rawClean.includes('300') ||
          rawClean.includes('180') ||
          rawClean.includes('240') ||
          rawClean.includes('penthouse') ||
          rawClean.includes('luxury') ||
          rawClean.includes('piscina')
        ) {
          selectedRange = 'price_3_high';
        }
      }

      if (selectedRange) {
        session.criteria.selectedPriceRange = selectedRange;
        const listingResult = await searchListingsService(
          cap,
          selectedRange,
          session.criteria.dateRangeKey,
          session.criteria.customDates
        );

        if (listingResult) {
          const listingSnapshot = {
            title: listingResult.title,
            priceUsd: listingResult.pricePerNight,
            zone: listingResult.location || 'Lechería',
            url: listingResult.url,
          };

          await updateSessionStep(phoneNumber, 'STEP_4_RESULT_AND_URL', {
            selectedPriceRange: selectedRange,
            matchedListingId: listingResult.id,
            listingSnapshot,
          });
          session.currentStep = 'STEP_4_RESULT_AND_URL';
          session.criteria.matchedListingId = listingResult.id;
          session.criteria.listingSnapshot = listingSnapshot;

          return buildListingCardResponse(listingResult);
        }

        // Fallback si no hay listados activos
        await updateSessionStep(phoneNumber, 'STEP_4_RESULT_AND_URL', {
            selectedPriceRange: selectedRange,
        });
        session.currentStep = 'STEP_4_RESULT_AND_URL';

        return {
          nextStep: 'STEP_4_RESULT_AND_URL',
          textMessage:
            `⏳ Estamos actualizando el inventario disponible en Lechería para esta búsqueda.\n\n` +
            `¿Deseas realizar otra consulta o hablar con nuestro asesor?\n\n` +
            `1️⃣ 🔄 *Nueva Consulta en Lechería*\n` +
            `2️⃣ 👤 *Hablar con un Asesor*\n` +
            `3️⃣ 🏠 *Menú Principal*`,
          interactive: buildStep4ResultInteractive(),
        };
      }

      return {
        nextStep: 'STEP_3_PRICE',
        textMessage:
          `❓ Por favor selecciona una de las opciones de precio (1, 2 o 3):\n\n` +
          getStepMessage('STEP_3_PRICE', session),
        interactive: buildStep3PriceInteractive(cap as WhatsAppCapacityKey),
      };
    }

    case 'STEP_4_RESULT_AND_URL': {
      if (rawClean === '1' || rawClean.includes('otra') || rawClean.includes('buscar') || rawClean.includes('nueva') || rawClean === 'btn_availability') {
        await updateSessionStep(phoneNumber, 'STEP_1_DATES');
        session.currentStep = 'STEP_1_DATES';
        return {
          nextStep: 'STEP_1_DATES',
          textMessage: getStepMessage('STEP_1_DATES', session),
          interactive: buildStep1DatesInteractive(),
        };
      }
      if (rawClean === '2' || rawClean.includes('asesor') || rawClean.includes('humano') || rawClean === 'btn_advisor' || rawClean === 'btn_agent') {
        await updateSessionStep(phoneNumber, 'HUMAN_AGENT');
        session.currentStep = 'HUMAN_AGENT';
        return {
          nextStep: 'HUMAN_AGENT',
          textMessage: getStepMessage('HUMAN_AGENT', session),
        };
      }
      if (rawClean === '3' || rawClean === '0' || rawClean.includes('menu') || rawClean.includes('home') || rawClean.includes('inicio') || rawClean === 'btn_menu') {
        await updateSessionStep(phoneNumber, 'MAIN_MENU', null);
        session.currentStep = 'MAIN_MENU';
        session.criteria = {};
        return {
          nextStep: 'MAIN_MENU',
          textMessage: getStepMessage('MAIN_MENU', session),
          interactive: buildMainMenuInteractive(session.senderName || ''),
        };
      }
      return {
        nextStep: 'STEP_4_RESULT_AND_URL',
        textMessage: getStepMessage('STEP_4_RESULT_AND_URL', session),
        interactive: buildStep4ResultInteractive(),
      };
    }

    case 'LOOKUP_BOOKING': {
      if (rawClean === '1' || rawClean.includes('buscar') || rawClean.includes('disponib')) {
        await updateSessionStep(phoneNumber, 'STEP_1_DATES');
        session.currentStep = 'STEP_1_DATES';
        return {
          nextStep: 'STEP_1_DATES',
          textMessage: getStepMessage('STEP_1_DATES', session),
        };
      }
      if (rawClean === '2' || rawClean.includes('asesor') || rawClean.includes('humano') || rawClean === 'btn_agent') {
        await updateSessionStep(phoneNumber, 'HUMAN_AGENT');
        session.currentStep = 'HUMAN_AGENT';
        return {
          nextStep: 'HUMAN_AGENT',
          textMessage: getStepMessage('HUMAN_AGENT', session),
        };
      }
      if (rawClean === '3' || rawClean === '0' || ['menu', 'hola', 'inicio'].includes(rawClean)) {
        await updateSessionStep(phoneNumber, 'MAIN_MENU', null);
        session.currentStep = 'MAIN_MENU';
        session.criteria = {};
        return {
          nextStep: 'MAIN_MENU',
          textMessage: getStepMessage('MAIN_MENU', session),
        };
      }

      const codeMatch =
        rawClean.match(/(?:ref:?\s*|#\s*)?([a-zA-Z0-9]{6,20})/i) ||
        rawClean.match(/(?:ven-?|#ven-?)?([a-z0-9]{4,8})/i);
      if (codeMatch && codeMatch[1]) {
        const bookingCode = codeMatch[1];
        const bookingResult = await lookupBookingByPhoneService(phoneNumber, bookingCode);
        return buildBookingCardResponse(bookingResult);
      }
      return {
        nextStep: 'LOOKUP_BOOKING',
        textMessage: getStepMessage('LOOKUP_BOOKING', session),
      };
    }

    case 'HUMAN_AGENT': {
      if (rawClean === '1' || rawClean === '0' || ['menu', 'hola', 'inicio'].includes(rawClean)) {
        await updateSessionStep(phoneNumber, 'MAIN_MENU', null);
        session.currentStep = 'MAIN_MENU';
        session.criteria = {};
        return {
          nextStep: 'MAIN_MENU',
          textMessage: getStepMessage('MAIN_MENU', session),
        };
      }
      return {
        nextStep: 'HUMAN_AGENT',
        textMessage: getStepMessage('HUMAN_AGENT', session),
      };
    }

    default: {
      await updateSessionStep(phoneNumber, 'MAIN_MENU');
      session.currentStep = 'MAIN_MENU';
      return {
        nextStep: 'MAIN_MENU',
        textMessage: getStepMessage('MAIN_MENU', session),
      };
    }
  }
}

