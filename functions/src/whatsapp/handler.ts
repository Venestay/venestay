import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import * as functions from 'firebase-functions';
import { db } from '../config/db';
import {
  SanitizedIncomingMessage,
  WhatsAppSessionDoc,
  WhatsAppStep,
  WhatsAppCapacityKey,
  BotStepResponse,
} from './types';
import { searchAvailableListingsService, lookupBookingByPhoneService } from './services';
import { buildListingCardResponse, buildBookingCardResponse } from './messages';
import {
  buildMainMenuInteractive,
  buildStep1DatesInteractive,
  buildStep2CapacityInteractive,
  buildStep3PriceInteractive,
  buildStep4ResultInteractive,
  buildPaymentMethodInteractive,
} from './interactive';
import {
  addDaysUtc,
  buildDaysInteractive,
  buildMonthsInteractive,
  buildNightsInteractive,
  buildWeeksInteractive,
  computeWeekendRange,
  formatDateRangeLabel,
  formatShortDateEs,
  parseFreeTextDateRange,
  parseIsoDate,
  toIsoDate,
} from './datePicker';
import {
  calculateEscrowBreakdown,
  createWhatsAppPendingBooking,
  getCustodyPaymentAccounts,
  parseGuestMiniKyc,
  parseStayDates,
  type CreateWhatsAppBookingParams,
  type CreateWhatsAppBookingResult,
  type CustodyPaymentAccounts,
  type WhatsAppPaymentMethodKey,
} from './bookingFlow';
import { getWhatsAppBotFeatures, type WhatsAppBotFeatures } from '../services/whatsapp/botFeatures';

const COLLECTION_NAME = 'whatsapp_sessions';
const TTL_HOURS = 24;

export interface ProcessWhatsAppMessageDeps {
  getOrCreateSession?: typeof getOrCreateSession;
  updateSessionStep?: typeof updateSessionStep;
  searchAvailableListings?: typeof searchAvailableListingsService;
  createBooking?: (params: CreateWhatsAppBookingParams) => Promise<CreateWhatsAppBookingResult>;
  getPaymentAccounts?: () => Promise<CustodyPaymentAccounts>;
  features?: Partial<WhatsAppBotFeatures>;
  now?: () => Date;
}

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

function looksLikeDateAttempt(rawClean: string): boolean {
  if (/\d{1,2}\s*[/-]\s*\d{1,2}/.test(rawClean)) return true;
  if (/\b\d{1,2}\s+al\s+\d{1,2}\b/.test(rawClean)) return true;
  if (/\b(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\w*\b/.test(rawClean) && /\d/.test(rawClean)) {
    return true;
  }
  return false;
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

  const now = Timestamp.now();
  const nowMs = Date.now();
  const expiresAt = Timestamp.fromDate(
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
  const now = Timestamp.now();
  const expiresAt = Timestamp.fromDate(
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
      updates[`criteria.${key}`] = value === undefined ? FieldValue.delete() : value;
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
  customParam?: string,
  showBookingLookup = false
): string {
  switch (step) {
    case 'MAIN_MENU':
      if (!showBookingLookup) {
        return (
          `👋 ¡Hola${session.senderName ? ` ${session.senderName}` : ''}! Bienvenido a *VeneStay*.\n\n` +
          `📍 Propiedades verificadas en *Lechería, Anzoátegui*.\n` +
          `📅 ¿Para qué fechas buscas alojamiento?\n\n` +
          `1️⃣ 🏖️ *Este fin de semana*\n` +
          `2️⃣ 🗓️ *Próximo fin de semana*\n` +
          `3️⃣ 📅 *Elegir fechas exactas* (mes, día y noches)\n` +
          `4️⃣ 🌴 *Fechas flexibles*\n` +
          `5️⃣ 👤 *Hablar con un Asesor*\n\n` +
          `_Responde 1-5 o escribe tus fechas directo (ej: 15 al 18 dic)_`
        );
      }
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
        `1️⃣ 🏖️ *Este fin de semana*\n` +
        `2️⃣ 🗓️ *Próximo fin de semana*\n` +
        `3️⃣ 📅 *Elegir fechas exactas* (mes, día y noches)\n` +
        `4️⃣ 🌴 *Fechas flexibles*\n\n` +
        `_También puedes escribirlas directo (ej: 15 al 18 dic) o escribir 0 para Menú_`
      );

    case 'STEP_1_CHECKIN_MONTH':
      return (
        `📅 *Paso 1 · Mes de llegada*\n` +
        `Selecciona el *mes* en que deseas llegar (o escribe tus fechas, ej: *15 al 18 dic*):`
      );

    case 'STEP_1_CHECKIN_WEEK':
      return `📆 *Paso 1 · Semana de llegada*\nSelecciona la *semana* en que deseas llegar:`;

    case 'STEP_1_CHECKIN_DAY':
      return `📅 *Paso 1 · Día de llegada*\nSelecciona el *día exacto de llegada* (Check-in):`;

    case 'STEP_1_NIGHTS':
      return (
        `🌙 *Paso 1 · Cantidad de noches*\n` +
        `Llegada: *${formatShortDateEs(session.criteria.selectedCheckIn || '')}*\n` +
        `¿Cuántas noches te gustaría hospedarte?`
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
          `💵 *Rango de Precios*\n` +
          `Elige el presupuesto por noche que más se ajuste a tu viaje:\n\n` +
          `1️⃣ 🏷️ *$50 - $65 USD / noche*\n` +
          `2️⃣ 🏷️ *$70 - $95 USD / noche*\n` +
          `3️⃣ 🏷️ *$100 - $140 USD / noche*\n` +
          `4️⃣ ✨ *Ver todas las opciones*\n\n` +
          `_Responde 1, 2, 3 o 4 (o escribe 0 para volver al Menú)_`
        );
      }
      if (cap === '3-4') {
        return (
          `✅ *Capacidad: ${label}* en Lechería.\n\n` +
          `💵 *Rango de Precios*\n` +
          `Elige el presupuesto por noche que más se ajuste a tu viaje:\n\n` +
          `1️⃣ 🏷️ *$50 - $70 USD / noche*\n` +
          `2️⃣ 🏷️ *$75 - $95 USD / noche*\n` +
          `3️⃣ 🏷️ *$100 - $140 USD / noche*\n` +
          `4️⃣ ✨ *Ver todas las opciones*\n\n` +
          `_Responde 1, 2, 3 o 4 (o escribe 0 para volver al Menú)_`
        );
      }
      return (
        `✅ *Capacidad: ${label}* en Lechería.\n\n` +
        `💵 *Rango de Precios*\n` +
        `Elige el presupuesto por noche que más se ajuste a tu viaje:\n\n` +
        `1️⃣ 🏷️ *$65 - $95 USD / noche*\n` +
        `2️⃣ 🏷️ *$100 - $150 USD / noche*\n` +
        `3️⃣ 🏷️ *$160 - $300 USD / noche*\n` +
        `4️⃣ ✨ *Ver todas las opciones*\n\n` +
        `_Responde 1, 2, 3 o 4 (o escribe 0 para volver al Menú)_`
      );
    }

    case 'STEP_4_RESULT_AND_URL':
      return (
        `🎯 *Esta es la propiedad disponible que coincide con tu búsqueda:*\n\n` +
        `${customParam || session.criteria.listingSnapshot?.title || 'Preparando la mejor opción para ti...'}\n\n` +
        `────────────────────\n` +
        `¿Cómo deseas continuar?\n` +
        `1️⃣ 🚀 *Reservar Ahora (Anticipo 20%)*\n` +
        `2️⃣ 🔄 *Nueva Consulta en Lechería*\n` +
        `3️⃣ 👤 *Hablar con un Asesor*\n` +
        `0️⃣ 🏠 *Menú Principal*`
      );

    case 'STEP_BOOKING_BREAKDOWN': {
      const b = session.criteria.bookingBreakdown;
      const title = session.criteria.listingSnapshot?.title || 'Alojamiento VeneStay Lechería';
      const datesText = b
        ? `${b.checkIn} al ${b.checkOut} (${b.nights} ${b.nights === 1 ? 'noche' : 'noches'})`
        : session.criteria.dateLabel || 'Por definir';
      const total = b ? b.totalAmount.toFixed(2) : '0.00';
      const dep20 = b ? b.deposit20.toFixed(2) : '0.00';
      const rem80 = b ? b.remaining80.toFixed(2) : '0.00';

      return (
        `🧾 *Resumen de Cotización — VeneStay*\n\n` +
        `• *Propiedad:* ${title}\n` +
        `• *Fechas:* ${datesText}\n` +
        `• *Monto Total:* $${total} USD\n\n` +
        `💰 *Plan de Pago Seguro 20/80 (Custodia VeneStay):*\n` +
        `• 🔒 *Anticipo del 20% (Custodia VeneStay):* $${dep20} USD\n` +
        `• 🔑 *Saldo del 80% (al Anfitrión en Check-in):* $${rem80} USD\n\n` +
        `_Al confirmar tu anticipo, las fechas quedan bloqueadas en el calendario._\n\n` +
        `¿Deseas continuar con la reserva?\n` +
        `1️⃣ ✅ *Continuar a Identificación*\n` +
        `0️⃣ ❌ *Cancelar y volver al Menú*`
      );
    }

    case 'STEP_GUEST_DATA': {
      const b = session.criteria.bookingBreakdown;
      const title = session.criteria.listingSnapshot?.title || 'Alojamiento VeneStay Lechería';
      const summaryHeader = b
        ? `🧾 *Resumen de tu Reserva — VeneStay*\n` +
          `• *Propiedad:* ${title}\n` +
          `• *Fechas:* ${b.checkIn} al ${b.checkOut} (${b.nights} ${b.nights === 1 ? 'noche' : 'noches'})\n` +
          `• *Total:* $${b.totalAmount.toFixed(2)} USD\n` +
          `• 🔒 *Anticipo 20% (Custodia VeneStay):* $${b.deposit20.toFixed(2)} USD\n` +
          `• 🔑 *Saldo 80% al Check-in:* $${b.remaining80.toFixed(2)} USD\n\n`
        : '';

      return (
        `${summaryHeader}` +
        `📋 *Paso Rápido: Identificación del Titular*\n\n` +
        `Para generar tu reserva y bloquear las fechas, escribe en un solo mensaje tu *Nombre Completo y Cédula o Pasaporte*.\n\n` +
        `✍️ *Ejemplo:* \`Carlos Rodriguez V-18234567\`\n\n` +
        `_💡 La persona registrada aquí debe coincidir con quien figure en el comprobante de pago. (Escribe 0 para cancelar)_`
      );
    }

    case 'STEP_PAYMENT_GATEWAY': {
      const refCode = session.criteria.bookingCode || 'PENDIENTE';
      const dep20 = session.criteria.bookingBreakdown?.deposit20?.toFixed(2) || '0.00';
      if (customParam) {
        return (
          `💳 *Reserva \`REF: ${refCode}\` — Anticipo 20%: $${dep20} USD*\n` +
          `• *Titular:* ${session.criteria.guestFullName || 'Huésped'} (${session.criteria.guestDocument || 'N/A'})\n\n` +
          `${customParam}\n\n` +
          `📸 *Siguiente paso:* Envía la *captura o PDF de tu comprobante* directamente por este chat.\n` +
          `_Escribe *CAMBIAR* para elegir otro método de pago o *ASESOR* si necesitas ayuda._`
        );
      }
      return (
        `💳 *Reserva Creada — Pendiente de Anticipo (20%)*\n\n` +
        `• *Código:* \`REF: ${refCode}\`\n` +
        `• *Monto a transferir (20%):* *$${dep20} USD*\n` +
        `• *Titular:* ${session.criteria.guestFullName || 'Huésped'} (${session.criteria.guestDocument || 'N/A'})\n\n` +
        `👇 *Selecciona tu método de pago preferido* para recibir los datos exactos:`
      );
    }

    case 'STEP_BOOKING_COMPLETED':
      return (
        `🎉 *¡Comprobante Recibido!*\n\n` +
        `• *Código:* \`REF: ${session.criteria.bookingCode || 'VENESTAY'}\`\n` +
        `• *Estado:* En verificación por Tesorería VeneStay.\n\n` +
        `Escribe *0* para volver al Menú Principal o *ASESOR* para soporte.`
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
 * Formatea los datos de un único método de pago elegido por el usuario (fácil de copiar en celular).
 */
function formatSinglePaymentMethodMessage(
  method: WhatsAppPaymentMethodKey,
  accounts: CustodyPaymentAccounts,
  depositUsd: number
): string {
  if (method === 'pago_movil') {
    const bsLine =
      accounts.usdtRateBs && accounts.usdtRateBs > 0
        ? `• *Monto en Bs (tasa USDT ${accounts.usdtRateBs.toFixed(2)}):* *Bs. ${(depositUsd * accounts.usdtRateBs).toFixed(2)}*\n`
        : `• *Monto:* $${depositUsd.toFixed(2)} USD calculados a *tasa USDT del día*\n`;
    return (
      `📱 *Datos para Pago Móvil:*\n` +
      bsLine +
      `• *Banco:* ${accounts.pagoMovil.bank}\n` +
      `• *Teléfono:* \`${accounts.pagoMovil.phone}\`\n` +
      `• *Cédula / RIF:* \`${accounts.pagoMovil.rif}\`\n` +
      `• *Titular:* ${accounts.pagoMovil.holder}`
    );
  }

  if (method === 'binance' && accounts.binance) {
    const idLine = accounts.binance.binanceId
      ? `• *Binance ID:* \`${accounts.binance.binanceId}\`\n`
      : '';
    return (
      `🟡 *Datos para Binance Pay (USDT):*\n` +
      `• *Monto exacto:* *${depositUsd.toFixed(2)} USDT*\n` +
      `• *Correo / ID:* \`${accounts.binance.emailOrId}\`\n` +
      idLine +
      `• *Titular:* ${accounts.binance.holder}`
    );
  }

  return (
    `💵 *Datos para Zelle (USD):*\n` +
    `• *Monto exacto:* *$${depositUsd.toFixed(2)} USD*\n` +
    `• *Correo:* \`${accounts.zelle.email}\`\n` +
    `• *Titular:* ${accounts.zelle.holder}\n` +
    `_💡 En el concepto coloca únicamente tu nombre o código REF._`
  );
}

/**
 * Formatea las cuentas de custodia oficiales para WhatsApp (respaldo).
 */
function formatCustodyAccountsMessage(accounts: CustodyPaymentAccounts): string {
  const binanceBlock = accounts.binance
    ? `\n*Binance Pay (USDT):*\n• ID/Correo: ${accounts.binance.emailOrId}\n• Titular: ${accounts.binance.holder}\n`
    : '';

  return (
    `🏦 *Cuentas Oficiales de Custodia VeneStay:*\n\n` +
    `*Pago Móvil Corporativo:*\n` +
    `• Banco: ${accounts.pagoMovil.bank}\n` +
    `• Teléfono: ${accounts.pagoMovil.phone}\n` +
    `• RIF: ${accounts.pagoMovil.rif}\n` +
    `• Titular: ${accounts.pagoMovil.holder}\n\n` +
    `*Zelle Corporativo:*\n` +
    `• Correo: ${accounts.zelle.email}\n` +
    `• Titular: ${accounts.zelle.holder}\n` +
    binanceBlock
  );
}

/**
 * Procesa el mensaje entrante mediante la máquina de estados.
 */
export async function processWhatsAppMessage(
  incoming: SanitizedIncomingMessage,
  deps: ProcessWhatsAppMessageDeps = {}
): Promise<BotStepResponse> {
  const { phoneNumber, body, senderName } = incoming;
  const rawClean = normalizeInput(body);

  const loadSession = deps.getOrCreateSession ?? getOrCreateSession;
  const saveStep = deps.updateSessionStep ?? updateSessionStep;
  const searchListingsFn = deps.searchAvailableListings ?? searchAvailableListingsService;
  const createBookingFn = deps.createBooking ?? createWhatsAppPendingBooking;
  const getAccountsFn = deps.getPaymentAccounts ?? getCustodyPaymentAccounts;
  const features = getWhatsAppBotFeatures(deps.features);
  const nowFn = deps.now ?? (() => new Date());

  // 1. Cargar o crear sesión con control de TTL
  const { session, isNewOrExpired } = await loadSession(phoneNumber, senderName);

  functions.logger.info('Procesando mensaje de sesión', {
    phoneNumber,
    currentStep: session.currentStep,
    input: rawClean,
    isNewOrExpired,
  });

  // Si es sesión nueva o expirada y no envió un comando directo, enviar Menú Principal
  const directStartCommands = features.bookingLookupMenu
    ? ['1', '2', '3', 'menu', 'hola', 'inicio']
    : ['1', '2', '3', '4', '5', 'menu', 'hola', 'inicio'];
  if (isNewOrExpired && !directStartCommands.includes(rawClean)) {
    return {
      nextStep: 'MAIN_MENU',
      textMessage: getStepMessage('MAIN_MENU', session, undefined, features.bookingLookupMenu),
      interactive: buildMainMenuInteractive(session.senderName || '', features.bookingLookupMenu),
    };
  }

  // 2. Parser de Comandos Globales (prioridad alta)
  if (
    ['menu', 'hola', 'inicio', 'start', '0', 'btn_menu', 'cancelar', 'salir'].includes(rawClean) ||
    rawClean === 'menu principal'
  ) {
    await saveStep(phoneNumber, 'MAIN_MENU', null);
    session.currentStep = 'MAIN_MENU';
    session.criteria = {};
    return {
      nextStep: 'MAIN_MENU',
      textMessage: getStepMessage('MAIN_MENU', session, undefined, features.bookingLookupMenu),
      interactive: buildMainMenuInteractive(session.senderName || '', features.bookingLookupMenu),
    };
  }

  const isBookingActionContext =
    session.currentStep === 'STEP_4_RESULT_AND_URL' ||
    session.currentStep === 'STEP_BOOKING_BREAKDOWN';
  const isFreeTextKycStep = session.currentStep === 'STEP_GUEST_DATA';

  if (
    features.bookingLookupMenu &&
    !isFreeTextKycStep &&
    !(isBookingActionContext && (rawClean.includes('reservar') || rawClean === 'btn_reserve_now' || rawClean === 'btn_book_now')) &&
    (rawClean === 'btn_booking' ||
      rawClean.includes('reserva') ||
      rawClean.includes('ref:') ||
      rawClean.startsWith('ref') ||
      rawClean.includes('#ven') ||
      rawClean.includes('ven-'))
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

    await saveStep(phoneNumber, 'LOOKUP_BOOKING');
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
    await saveStep(phoneNumber, 'HUMAN_AGENT');
    session.currentStep = 'HUMAN_AGENT';
    return {
      nextStep: 'HUMAN_AGENT',
      textMessage: getStepMessage('HUMAN_AGENT', session),
    };
  }

  if (
    !isFreeTextKycStep &&
    (rawClean === 'btn_availability' ||
      rawClean.includes('disponib') ||
      rawClean.includes('alquilar') ||
      rawClean.includes('buscar') ||
      rawClean.includes('hospedaje'))
  ) {
    await saveStep(phoneNumber, 'STEP_1_DATES');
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
      if (features.bookingLookupMenu) {
        if (rawClean === '1' || rawClean.includes('disponib') || rawClean === 'fechas') {
          await saveStep(phoneNumber, 'STEP_1_DATES');
          session.currentStep = 'STEP_1_DATES';
          return {
            nextStep: 'STEP_1_DATES',
            textMessage: getStepMessage('STEP_1_DATES', session),
            interactive: buildStep1DatesInteractive(),
          };
        }
        if (rawClean === '2' || rawClean.includes('reserva')) {
          await saveStep(phoneNumber, 'LOOKUP_BOOKING');
          session.currentStep = 'LOOKUP_BOOKING';
          return {
            nextStep: 'LOOKUP_BOOKING',
            textMessage: getStepMessage('LOOKUP_BOOKING', session),
          };
        }
        if (rawClean === '3' || rawClean.includes('asesor')) {
          await saveStep(phoneNumber, 'HUMAN_AGENT');
          session.currentStep = 'HUMAN_AGENT';
          return {
            nextStep: 'HUMAN_AGENT',
            textMessage: getStepMessage('HUMAN_AGENT', session),
          };
        }

        return {
          nextStep: 'MAIN_MENU',
          textMessage:
            `❓ Opción no reconocida. Por favor selecciona una de las opciones:\n\n` +
            getStepMessage('MAIN_MENU', session, undefined, features.bookingLookupMenu),
          interactive: buildMainMenuInteractive(session.senderName || '', features.bookingLookupMenu),
        };
      }

      // Modo acortado (SPEC-WHATSAPP-UX-SHORT-FLOW-002): Fechas directo en el 1er menú + Asesor en 5
      if (rawClean === '5' || rawClean === 'btn_agent' || rawClean.includes('asesor')) {
        await saveStep(phoneNumber, 'HUMAN_AGENT');
        session.currentStep = 'HUMAN_AGENT';
        return {
          nextStep: 'HUMAN_AGENT',
          textMessage: getStepMessage('HUMAN_AGENT', session),
        };
      }

      // Intenta resolver fechas directo desde el 1er menú (misma lógica que STEP_1_DATES)
      const freeParsedMain = parseFreeTextDateRange(body);
      if (freeParsedMain) {
        const customDates = { checkIn: freeParsedMain.checkIn, checkOut: freeParsedMain.checkOut };
        await saveStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'custom',
          dateLabel: freeParsedMain.label,
          customDates,
          nights: freeParsedMain.nights,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.dateRangeKey = 'custom';
        session.criteria.dateLabel = freeParsedMain.label;
        session.criteria.customDates = customDates;
        session.criteria.nights = freeParsedMain.nights;
        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: `✅ *Fechas:* ${freeParsedMain.label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
          interactive: buildStep2CapacityInteractive(),
        };
      }

      if (
        rawClean === '3' ||
        rawClean === 'date_exact_picker' ||
        rawClean === 'date_custom' ||
        rawClean.includes('fechas exactas') ||
        rawClean.includes('elegir fechas')
      ) {
        await saveStep(phoneNumber, 'STEP_1_CHECKIN_MONTH');
        session.currentStep = 'STEP_1_CHECKIN_MONTH';
        return {
          nextStep: 'STEP_1_CHECKIN_MONTH',
          textMessage: getStepMessage('STEP_1_CHECKIN_MONTH', session),
          interactive: buildMonthsInteractive(),
        };
      }

      if (
        rawClean === '1' ||
        rawClean === 'date_weekend' ||
        rawClean.includes('este fin de semana') ||
        rawClean.includes('weekend')
      ) {
        const wk = computeWeekendRange('this_weekend');
        const customDates = { checkIn: wk.checkIn, checkOut: wk.checkOut };
        await saveStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'this_weekend',
          dateLabel: wk.label,
          customDates,
          nights: wk.nights,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.dateRangeKey = 'this_weekend';
        session.criteria.dateLabel = wk.label;
        session.criteria.customDates = customDates;
        session.criteria.nights = wk.nights;
        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: `✅ *Fechas:* ${wk.label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
          interactive: buildStep2CapacityInteractive(),
        };
      }

      if (
        rawClean === '2' ||
        rawClean === 'date_next_weekend' ||
        rawClean === 'date_next_week' ||
        rawClean.includes('proximo fin de semana') ||
        rawClean.includes('proxima semana')
      ) {
        const wk = computeWeekendRange('next_weekend');
        const customDates = { checkIn: wk.checkIn, checkOut: wk.checkOut };
        await saveStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'next_weekend',
          dateLabel: wk.label,
          customDates,
          nights: wk.nights,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.dateRangeKey = 'next_weekend';
        session.criteria.dateLabel = wk.label;
        session.criteria.customDates = customDates;
        session.criteria.nights = wk.nights;
        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: `✅ *Fechas:* ${wk.label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
          interactive: buildStep2CapacityInteractive(),
        };
      }

      if (
        rawClean === '4' ||
        rawClean === 'date_flexible' ||
        rawClean.includes('flexible') ||
        rawClean.includes('sin fecha')
      ) {
        await saveStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'flexible',
          dateLabel: 'Fechas flexibles',
          customDates: undefined,
          nights: undefined,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.dateRangeKey = 'flexible';
        session.criteria.dateLabel = 'Fechas flexibles';
        session.criteria.customDates = undefined;
        session.criteria.nights = undefined;
        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: getStepMessage('STEP_2_CAPACITY', session),
          interactive: buildStep2CapacityInteractive(),
        };
      }

      // Fallback amigable → si intentó escribir una fecha inválida, explicar el motivo
      const dateHint = looksLikeDateAttempt(rawClean)
        ? `⚠️ *No pudimos validar esas fechas.*\nAsegúrate de que sean *fechas futuras*, de mínimo *1 noche* y máximo *30 noches* (ej: \`15 al 18 dic\` o \`20/12 al 23/12\`).\n\n`
        : `❓ Opción no reconocida. Por favor selecciona una de las opciones:\n\n`;

      return {
        nextStep: 'MAIN_MENU',
        textMessage:
          dateHint +
          getStepMessage('MAIN_MENU', session, undefined, features.bookingLookupMenu),
        interactive: buildMainMenuInteractive(session.senderName || '', features.bookingLookupMenu),
      };
    }

    case 'STEP_1_DATES': {
      // 1. Parser libre en español (ej: "15 al 18 dic", "20/12 al 23/12")
      const freeParsed = parseFreeTextDateRange(body);
      if (freeParsed) {
        const customDates = { checkIn: freeParsed.checkIn, checkOut: freeParsed.checkOut };
        await updateSessionStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'custom',
          dateLabel: freeParsed.label,
          customDates,
          nights: freeParsed.nights,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.dateRangeKey = 'custom';
        session.criteria.dateLabel = freeParsed.label;
        session.criteria.customDates = customDates;
        session.criteria.nights = freeParsed.nights;

        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: `✅ *Fechas:* ${freeParsed.label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
          interactive: buildStep2CapacityInteractive(),
        };
      }

      // 2. Selector tocable de fechas exactas (mes -> semana -> día -> noches)
      if (
        rawClean === '3' ||
        rawClean === 'date_exact_picker' ||
        rawClean === 'date_custom' ||
        rawClean.includes('fechas exactas') ||
        rawClean.includes('elegir fechas')
      ) {
        await updateSessionStep(phoneNumber, 'STEP_1_CHECKIN_MONTH');
        session.currentStep = 'STEP_1_CHECKIN_MONTH';
        return {
          nextStep: 'STEP_1_CHECKIN_MONTH',
          textMessage: getStepMessage('STEP_1_CHECKIN_MONTH', session),
          interactive: buildMonthsInteractive(),
        };
      }

      // 3. Accesos rápidos con fechas reales
      if (
        rawClean === '1' ||
        rawClean === 'date_weekend' ||
        rawClean.includes('este fin de semana') ||
        rawClean.includes('weekend')
      ) {
        const wk = computeWeekendRange('this_weekend');
        const customDates = { checkIn: wk.checkIn, checkOut: wk.checkOut };
        await updateSessionStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'this_weekend',
          dateLabel: wk.label,
          customDates,
          nights: wk.nights,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.dateRangeKey = 'this_weekend';
        session.criteria.dateLabel = wk.label;
        session.criteria.customDates = customDates;
        session.criteria.nights = wk.nights;

        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: `✅ *Fechas:* ${wk.label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
          interactive: buildStep2CapacityInteractive(),
        };
      }

      if (
        rawClean === '2' ||
        rawClean === 'date_next_weekend' ||
        rawClean === 'date_next_week' ||
        rawClean.includes('proximo fin de semana') ||
        rawClean.includes('proxima semana')
      ) {
        const wk = computeWeekendRange('next_weekend');
        const customDates = { checkIn: wk.checkIn, checkOut: wk.checkOut };
        await updateSessionStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'next_weekend',
          dateLabel: wk.label,
          customDates,
          nights: wk.nights,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.dateRangeKey = 'next_weekend';
        session.criteria.dateLabel = wk.label;
        session.criteria.customDates = customDates;
        session.criteria.nights = wk.nights;

        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: `✅ *Fechas:* ${wk.label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
          interactive: buildStep2CapacityInteractive(),
        };
      }

      if (
        rawClean === '4' ||
        rawClean === 'date_flexible' ||
        rawClean.includes('flexible') ||
        rawClean.includes('sin fecha')
      ) {
        await updateSessionStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'flexible',
          dateLabel: 'Fechas flexibles',
          customDates: undefined,
          nights: undefined,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.dateRangeKey = 'flexible';
        session.criteria.dateLabel = 'Fechas flexibles';
        session.criteria.customDates = undefined;
        session.criteria.nights = undefined;

        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: getStepMessage('STEP_2_CAPACITY', session),
          interactive: buildStep2CapacityInteractive(),
        };
      }

      const step1Hint = looksLikeDateAttempt(rawClean)
        ? `⚠️ *No pudimos validar esas fechas.*\nAsegúrate de que sean *fechas futuras*, de mínimo *1 noche* y máximo *30 noches* (ej: \`15 al 18 dic\`).\n\n`
        : `❓ ¿Para qué fechas buscas hospedaje?\n\n`;

      return {
        nextStep: 'STEP_1_DATES',
        textMessage: step1Hint + getStepMessage('STEP_1_DATES', session),
        interactive: buildStep1DatesInteractive(),
      };
    }

    case 'STEP_1_CHECKIN_MONTH': {
      const freeParsed = parseFreeTextDateRange(body);
      if (freeParsed) {
        const customDates = { checkIn: freeParsed.checkIn, checkOut: freeParsed.checkOut };
        await updateSessionStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'custom',
          dateLabel: freeParsed.label,
          customDates,
          nights: freeParsed.nights,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.customDates = customDates;
        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: `✅ *Fechas:* ${freeParsed.label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
          interactive: buildStep2CapacityInteractive(),
        };
      }

      const monthMatch = /^month_(\d{4}-\d{2})$/.exec(rawClean);
      if (monthMatch) {
        const yearMonth = monthMatch[1];
        const weeksRes = buildWeeksInteractive(yearMonth);
        if (weeksRes) {
          if (weeksRes.skipToDaysStartIso) {
            await updateSessionStep(phoneNumber, 'STEP_1_CHECKIN_DAY', {
              selectedMonth: yearMonth,
              selectedWeekStart: weeksRes.skipToDaysStartIso,
            });
            session.currentStep = 'STEP_1_CHECKIN_DAY';
            return {
              nextStep: 'STEP_1_CHECKIN_DAY',
              textMessage: getStepMessage('STEP_1_CHECKIN_DAY', session),
              interactive: weeksRes.interactive,
            };
          }

          await updateSessionStep(phoneNumber, 'STEP_1_CHECKIN_WEEK', {
            selectedMonth: yearMonth,
          });
          session.currentStep = 'STEP_1_CHECKIN_WEEK';
          return {
            nextStep: 'STEP_1_CHECKIN_WEEK',
            textMessage: getStepMessage('STEP_1_CHECKIN_WEEK', session),
            interactive: weeksRes.interactive,
          };
        }
      }

      return {
        nextStep: 'STEP_1_CHECKIN_MONTH',
        textMessage: getStepMessage('STEP_1_CHECKIN_MONTH', session),
        interactive: buildMonthsInteractive(),
      };
    }

    case 'STEP_1_CHECKIN_WEEK': {
      const freeParsed = parseFreeTextDateRange(body);
      if (freeParsed) {
        const customDates = { checkIn: freeParsed.checkIn, checkOut: freeParsed.checkOut };
        await updateSessionStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'custom',
          dateLabel: freeParsed.label,
          customDates,
          nights: freeParsed.nights,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.customDates = customDates;
        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: `✅ *Fechas:* ${freeParsed.label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
          interactive: buildStep2CapacityInteractive(),
        };
      }

      const weekMatch = /^week_(\d{4}-\d{2}-\d{2})$/.exec(rawClean);
      if (weekMatch) {
        const weekStartIso = weekMatch[1];
        await updateSessionStep(phoneNumber, 'STEP_1_CHECKIN_DAY', {
          selectedWeekStart: weekStartIso,
        });
        session.currentStep = 'STEP_1_CHECKIN_DAY';
        return {
          nextStep: 'STEP_1_CHECKIN_DAY',
          textMessage: getStepMessage('STEP_1_CHECKIN_DAY', session),
          interactive: buildDaysInteractive(weekStartIso),
        };
      }

      const fallbackWeeks = session.criteria.selectedMonth
        ? buildWeeksInteractive(session.criteria.selectedMonth)
        : null;
      return {
        nextStep: 'STEP_1_CHECKIN_WEEK',
        textMessage: getStepMessage('STEP_1_CHECKIN_WEEK', session),
        interactive: fallbackWeeks?.interactive ?? buildMonthsInteractive(),
      };
    }

    case 'STEP_1_CHECKIN_DAY': {
      const freeParsed = parseFreeTextDateRange(body);
      if (freeParsed) {
        const customDates = { checkIn: freeParsed.checkIn, checkOut: freeParsed.checkOut };
        await updateSessionStep(phoneNumber, 'STEP_2_CAPACITY', {
          dateRangeKey: 'custom',
          dateLabel: freeParsed.label,
          customDates,
          nights: freeParsed.nights,
        });
        session.currentStep = 'STEP_2_CAPACITY';
        session.criteria.customDates = customDates;
        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage: `✅ *Fechas:* ${freeParsed.label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
          interactive: buildStep2CapacityInteractive(),
        };
      }

      const dayMatch = /^day_(\d{4}-\d{2}-\d{2})$/.exec(rawClean);
      if (dayMatch && parseIsoDate(dayMatch[1])) {
        const checkInIso = dayMatch[1];
        await updateSessionStep(phoneNumber, 'STEP_1_NIGHTS', {
          selectedCheckIn: checkInIso,
        });
        session.currentStep = 'STEP_1_NIGHTS';
        session.criteria.selectedCheckIn = checkInIso;
        return {
          nextStep: 'STEP_1_NIGHTS',
          textMessage: getStepMessage('STEP_1_NIGHTS', session),
          interactive: buildNightsInteractive(checkInIso),
        };
      }

      return {
        nextStep: 'STEP_1_CHECKIN_DAY',
        textMessage: getStepMessage('STEP_1_CHECKIN_DAY', session),
        interactive: session.criteria.selectedWeekStart
          ? buildDaysInteractive(session.criteria.selectedWeekStart)
          : buildMonthsInteractive(),
      };
    }

    case 'STEP_1_NIGHTS': {
      const checkInIso = session.criteria.selectedCheckIn || '';
      const checkInDate = parseIsoDate(checkInIso);
      const nightsMatch = /^nights_(\d{1,2})$/.exec(rawClean) || /^(\d{1,2})(?:\s*noches?)?$/.exec(rawClean);

      if (checkInDate && nightsMatch) {
        const nights = Number(nightsMatch[1]);
        if (nights >= 1 && nights <= 30) {
          const checkOutIso = toIsoDate(addDaysUtc(checkInDate, nights));
          const label = formatDateRangeLabel(checkInIso, checkOutIso);
          const customDates = { checkIn: checkInIso, checkOut: checkOutIso };

          await updateSessionStep(phoneNumber, 'STEP_2_CAPACITY', {
            dateRangeKey: 'custom',
            dateLabel: label,
            customDates,
            nights,
          });
          session.currentStep = 'STEP_2_CAPACITY';
          session.criteria.dateRangeKey = 'custom';
          session.criteria.dateLabel = label;
          session.criteria.customDates = customDates;
          session.criteria.nights = nights;

          return {
            nextStep: 'STEP_2_CAPACITY',
            textMessage: `✅ *Fechas:* ${label}\n\n${getStepMessage('STEP_2_CAPACITY', session)}`,
            interactive: buildStep2CapacityInteractive(),
          };
        }
      }

      return {
        nextStep: 'STEP_1_NIGHTS',
        textMessage: getStepMessage('STEP_1_NIGHTS', session),
        interactive: checkInIso ? buildNightsInteractive(checkInIso) : buildMonthsInteractive(),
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
        session.criteria.capacityKey = selectedCap;

        // Salto inteligente de presupuesto (SPEC-WHATSAPP-UX-SHORT-FLOW-002):
        // Si hay 1..5 propiedades libres, mostrar directo la foto; si hay >5 (catálogo amplio), ofrecer filtro de precio.
        const availableAll = await searchListingsFn(
          selectedCap,
          'price_all',
          session.criteria.dateRangeKey,
          session.criteria.customDates
        );

        if (availableAll.length === 0 && session.criteria.customDates) {
          await saveStep(phoneNumber, 'STEP_4_RESULT_AND_URL', { capacityKey: selectedCap });
          session.currentStep = 'STEP_4_RESULT_AND_URL';
          const noAvailMsg =
            `😔 *Sin disponibilidad para las fechas elegidas*\n` +
            `📅 ${session.criteria.dateLabel || `${session.criteria.customDates.checkIn} al ${session.criteria.customDates.checkOut}`}\n\n` +
            `Todos nuestros alojamientos en Lechería están reservados en esas fechas.\n` +
            `¿Deseas probar con *otras fechas* o hablar con un asesor para ver alternativas cercanas?`;
          return {
            nextStep: 'STEP_4_RESULT_AND_URL',
            textMessage:
              `${noAvailMsg}\n\n` +
              `1️⃣ 🔄 *Nueva Consulta en Lechería*\n` +
              `2️⃣ 👤 *Hablar con un Asesor*\n` +
              `3️⃣ 🏠 *Menú Principal*`,
            interactive: buildStep4ResultInteractive(),
          };
        }

        if (availableAll.length >= 1 && availableAll.length <= 5) {
          const listingResult = availableAll[0];
          const hasMoreOptions = availableAll.length > 1;
          const shownListingIds = [listingResult.id];
          const listingSnapshot = {
            title: listingResult.title,
            priceUsd: listingResult.pricePerNight,
            zone: listingResult.location || 'Lechería',
            url: listingResult.url,
          };

          await saveStep(phoneNumber, 'STEP_4_RESULT_AND_URL', {
            capacityKey: selectedCap,
            selectedPriceRange: 'price_all',
            matchedListingId: listingResult.id,
            shownListingIds,
            listingSnapshot,
          });
          session.currentStep = 'STEP_4_RESULT_AND_URL';
          session.criteria.selectedPriceRange = 'price_all';
          session.criteria.matchedListingId = listingResult.id;
          session.criteria.shownListingIds = shownListingIds;
          session.criteria.listingSnapshot = listingSnapshot;

          return buildListingCardResponse(listingResult, hasMoreOptions);
        }

        await saveStep(phoneNumber, 'STEP_3_PRICE', { capacityKey: selectedCap });
        session.currentStep = 'STEP_3_PRICE';
        return {
          nextStep: 'STEP_3_PRICE',
          textMessage: getStepMessage('STEP_3_PRICE', session),
          interactive: buildStep3PriceInteractive(selectedCap),
        };
      }

      // Detectar grupos mayores a 8 personas (capacidad máxima por unidad)
      const guestCountMatch = rawClean.match(/\b(\d{1,2})\b/);
      if (guestCountMatch && Number(guestCountMatch[1]) > 8) {
        return {
          nextStep: 'STEP_2_CAPACITY',
          textMessage:
            `👥 Nuestros alojamientos aceptan hasta *8 personas* por unidad.\n` +
            `Si viajas en un grupo más grande, escribe *ASESOR* para combinar varias unidades, o elige una capacidad abajo:\n\n` +
            getStepMessage('STEP_2_CAPACITY', session),
          interactive: buildStep2CapacityInteractive(),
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

      if (
        rawClean === '4' ||
        rawClean === 'price_all' ||
        rawClean.includes('todas') ||
        rawClean.includes('cualquier')
      ) {
        selectedRange = 'price_all';
      } else if (cap === '1-2') {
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
        const availableListings = await searchListingsFn(
          cap,
          selectedRange,
          session.criteria.dateRangeKey,
          session.criteria.customDates
        );

        if (availableListings.length > 0) {
          const listingResult = availableListings[0];
          const hasMoreOptions = availableListings.length > 1;
          const shownListingIds = [listingResult.id];
          const listingSnapshot = {
            title: listingResult.title,
            priceUsd: listingResult.pricePerNight,
            zone: listingResult.location || 'Lechería',
            url: listingResult.url,
          };

          await updateSessionStep(phoneNumber, 'STEP_4_RESULT_AND_URL', {
            selectedPriceRange: selectedRange,
            matchedListingId: listingResult.id,
            shownListingIds,
            listingSnapshot,
          });
          session.currentStep = 'STEP_4_RESULT_AND_URL';
          session.criteria.matchedListingId = listingResult.id;
          session.criteria.shownListingIds = shownListingIds;
          session.criteria.listingSnapshot = listingSnapshot;

          return buildListingCardResponse(listingResult, hasMoreOptions);
        }

        // Sin disponibilidad para esas fechas exactas o inventario en actualización
        await updateSessionStep(phoneNumber, 'STEP_4_RESULT_AND_URL', {
          selectedPriceRange: selectedRange,
        });
        session.currentStep = 'STEP_4_RESULT_AND_URL';

        const noAvailMsg = session.criteria.customDates
          ? `😔 *Sin disponibilidad para las fechas elegidas*\n` +
            `📅 ${session.criteria.dateLabel || `${session.criteria.customDates.checkIn} al ${session.criteria.customDates.checkOut}`}\n\n` +
            `Todos nuestros alojamientos en Lechería están reservados en esas fechas.\n` +
            `¿Deseas probar con *otras fechas* o hablar con un asesor para ver alternativas cercanas?`
          : `⏳ Estamos actualizando el inventario disponible en Lechería para esta búsqueda.\n\n` +
            `¿Deseas realizar otra consulta o hablar con nuestro asesor?`;

        return {
          nextStep: 'STEP_4_RESULT_AND_URL',
          textMessage:
            `${noAvailMsg}\n\n` +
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
      if (
        rawClean === 'btn_next_option' ||
        rawClean.includes('otra opcion') ||
        rawClean.includes('siguiente opcion') ||
        rawClean.includes('ver otra')
      ) {
        const cap = session.criteria.capacityKey || '1-2';
        const priceRange = session.criteria.selectedPriceRange || 'price_1_mid';
        const shown = new Set(session.criteria.shownListingIds || []);
        if (session.criteria.matchedListingId) {
          shown.add(session.criteria.matchedListingId);
        }

        const availableListings = await searchAvailableListingsService(
          cap,
          priceRange,
          session.criteria.dateRangeKey,
          session.criteria.customDates
        );
        const remaining = availableListings.filter((item) => !shown.has(item.id));

        if (remaining.length > 0) {
          const nextListing = remaining[0];
          const hasMoreOptions = remaining.length > 1;
          const updatedShown = [...shown, nextListing.id];
          const listingSnapshot = {
            title: nextListing.title,
            priceUsd: nextListing.pricePerNight,
            zone: nextListing.location || 'Lechería',
            url: nextListing.url,
          };

          await updateSessionStep(phoneNumber, 'STEP_4_RESULT_AND_URL', {
            matchedListingId: nextListing.id,
            shownListingIds: updatedShown,
            listingSnapshot,
          });
          session.criteria.matchedListingId = nextListing.id;
          session.criteria.shownListingIds = updatedShown;
          session.criteria.listingSnapshot = listingSnapshot;

          return buildListingCardResponse(nextListing, hasMoreOptions);
        }

        return {
          nextStep: 'STEP_4_RESULT_AND_URL',
          textMessage:
            `✅ Ya te mostramos todas las propiedades disponibles para esos criterios.\n\n` +
            `¿Quieres reservar la última opción, probar con otras fechas/presupuesto o hablar con un asesor?`,
          interactive: buildStep4ResultInteractive(false),
        };
      }

      if (
        rawClean === '1' ||
        rawClean === 'btn_reserve_now' ||
        rawClean === 'btn_book_now' ||
        rawClean.includes('reservar') ||
        rawClean.includes('anticipo')
      ) {
        if (!session.criteria.matchedListingId || !session.criteria.listingSnapshot) {
          await saveStep(phoneNumber, 'STEP_1_DATES');
          session.currentStep = 'STEP_1_DATES';
          return {
            nextStep: 'STEP_1_DATES',
            textMessage:
              `⚠️ Necesitamos confirmar primero las fechas y la propiedad.\n\n` +
              getStepMessage('STEP_1_DATES', session),
            interactive: buildStep1DatesInteractive(),
          };
        }

        // Si eligió "Fechas flexibles" (sin fechas concretas), exigir fechas exactas antes de reservar
        if (
          !session.criteria.customDates?.checkIn ||
          !session.criteria.customDates?.checkOut ||
          session.criteria.dateRangeKey === 'flexible'
        ) {
          await saveStep(phoneNumber, 'STEP_1_CHECKIN_MONTH');
          session.currentStep = 'STEP_1_CHECKIN_MONTH';
          return {
            nextStep: 'STEP_1_CHECKIN_MONTH',
            textMessage:
              `📅 Antes de reservar *${session.criteria.listingSnapshot.title}*, necesitamos confirmar tus *fechas exactas* de llegada y salida.\n\n` +
              getStepMessage('STEP_1_CHECKIN_MONTH', session),
            interactive: buildMonthsInteractive(),
          };
        }

        const checkIn = session.criteria.customDates.checkIn;
        const checkOut = session.criteria.customDates.checkOut;
        const nights = session.criteria.nights || parseStayDates(`${checkIn} al ${checkOut}`, nowFn())?.nights || 2;
        const calc = calculateEscrowBreakdown(session.criteria.listingSnapshot.priceUsd, nights);
        const bookingBreakdown = {
          totalAmount: calc.totalAmount,
          deposit20: calc.deposit20,
          remaining80: calc.remaining80,
          nights: calc.nights,
          checkIn,
          checkOut,
        };

        await saveStep(phoneNumber, 'STEP_GUEST_DATA', {
          customDates: { checkIn, checkOut },
          nights: calc.nights,
          bookingBreakdown,
        });
        session.currentStep = 'STEP_GUEST_DATA';
        session.criteria.customDates = { checkIn, checkOut };
        session.criteria.nights = calc.nights;
        session.criteria.bookingBreakdown = bookingBreakdown;

        return {
          nextStep: 'STEP_GUEST_DATA',
          textMessage: getStepMessage('STEP_GUEST_DATA', session),
        };
      }

      if (
        rawClean === '2' ||
        rawClean.includes('otra') ||
        rawClean.includes('buscar') ||
        rawClean.includes('nueva') ||
        rawClean === 'btn_availability'
      ) {
        await saveStep(phoneNumber, 'STEP_1_DATES');
        session.currentStep = 'STEP_1_DATES';
        return {
          nextStep: 'STEP_1_DATES',
          textMessage: getStepMessage('STEP_1_DATES', session),
          interactive: buildStep1DatesInteractive(),
        };
      }
      if (
        rawClean === '3' ||
        rawClean.includes('asesor') ||
        rawClean.includes('humano') ||
        rawClean === 'btn_advisor' ||
        rawClean === 'btn_agent'
      ) {
        await saveStep(phoneNumber, 'HUMAN_AGENT');
        session.currentStep = 'HUMAN_AGENT';
        return {
          nextStep: 'HUMAN_AGENT',
          textMessage: getStepMessage('HUMAN_AGENT', session),
        };
      }
      if (
        rawClean === '0' ||
        rawClean.includes('menu') ||
        rawClean.includes('home') ||
        rawClean.includes('inicio') ||
        rawClean === 'btn_menu'
      ) {
        await saveStep(phoneNumber, 'MAIN_MENU', null);
        session.currentStep = 'MAIN_MENU';
        session.criteria = {};
        return {
          nextStep: 'MAIN_MENU',
          textMessage: getStepMessage('MAIN_MENU', session, undefined, features.bookingLookupMenu),
          interactive: buildMainMenuInteractive(session.senderName || '', features.bookingLookupMenu),
        };
      }
      return {
        nextStep: 'STEP_4_RESULT_AND_URL',
        textMessage: getStepMessage('STEP_4_RESULT_AND_URL', session),
        interactive: buildStep4ResultInteractive(),
      };
    }

    case 'STEP_BOOKING_BREAKDOWN': {
      if (
        rawClean === '1' ||
        rawClean === 'si' ||
        rawClean.includes('continuar') ||
        rawClean.includes('confirmar') ||
        rawClean.includes('reservar') ||
        rawClean.includes('identific')
      ) {
        await saveStep(phoneNumber, 'STEP_GUEST_DATA');
        session.currentStep = 'STEP_GUEST_DATA';
        return {
          nextStep: 'STEP_GUEST_DATA',
          textMessage: getStepMessage('STEP_GUEST_DATA', session),
        };
      }

      return {
        nextStep: 'STEP_BOOKING_BREAKDOWN',
        textMessage:
          `❓ Responde *1* para continuar a identificación o *0* para cancelar:\n\n` +
          getStepMessage('STEP_BOOKING_BREAKDOWN', session),
      };
    }

    case 'STEP_GUEST_DATA': {
      const kyc = parseGuestMiniKyc(body, { strictValidation: features.kycStrictValidation });
      if (!kyc.valid) {
        const nextAttempts = (session.criteria.invalidAttempts || 0) + 1;
        await saveStep(phoneNumber, 'STEP_GUEST_DATA', { invalidAttempts: nextAttempts });
        session.criteria.invalidAttempts = nextAttempts;
        const helpHint =
          nextAttempts >= 3
            ? `\n\n💡 _¿Prefieres que un asesor humano complete la reserva contigo? Escribe *ASESOR* o *0* para volver al Menú._`
            : '';
        return {
          nextStep: 'STEP_GUEST_DATA',
          textMessage: `❓ ${kyc.errorMessage || 'Datos incompletos.'}${helpHint}`,
        };
      }

      const listingId = session.criteria.matchedListingId;
      const dates = session.criteria.customDates;
      const nights = session.criteria.nights || session.criteria.bookingBreakdown?.nights || 2;

      if (!listingId || !dates?.checkIn || !dates?.checkOut) {
        await saveStep(phoneNumber, 'STEP_1_DATES');
        session.currentStep = 'STEP_1_DATES';
        return {
          nextStep: 'STEP_1_DATES',
          textMessage:
            `⚠️ Faltan los datos de fechas o propiedad. Volvamos a elegir tus fechas:\n\n` +
            getStepMessage('STEP_1_DATES', session),
          interactive: buildStep1DatesInteractive(),
        };
      }

      const creation = await createBookingFn({
        listingId,
        guestPhone: phoneNumber,
        guestFullName: kyc.guestFullName,
        guestDocument: kyc.guestDocument,
        guestKycRaw: kyc.rawText,
        checkIn: dates.checkIn,
        checkOut: dates.checkOut,
        nights,
        capacityKey: session.criteria.capacityKey,
      });

      if (!creation.ok) {
        if (creation.reason === 'EXISTING_PENDING_BOOKING') {
          await saveStep(phoneNumber, 'STEP_PAYMENT_GATEWAY', {
            bookingCode: creation.existingBookingCode,
            invalidAttempts: 0,
          });
          session.currentStep = 'STEP_PAYMENT_GATEWAY';
          return {
            nextStep: 'STEP_PAYMENT_GATEWAY',
            textMessage: `⏳ ${creation.message}`,
          };
        }

        await saveStep(phoneNumber, 'STEP_1_DATES', { invalidAttempts: 0 });
        session.currentStep = 'STEP_1_DATES';
        return {
          nextStep: 'STEP_1_DATES',
          textMessage:
            `⚠️ ${creation.message}\n\n` +
            `Por favor selecciona otras fechas para verificar disponibilidad:\n\n` +
            getStepMessage('STEP_1_DATES', session),
          interactive: buildStep1DatesInteractive(),
        };
      }

      const accounts = await getAccountsFn();
      const updatedBreakdown = {
        totalAmount: creation.breakdown.totalAmount,
        deposit20: creation.breakdown.deposit20,
        remaining80: creation.breakdown.remaining80,
        nights: creation.breakdown.nights,
        checkIn: dates.checkIn,
        checkOut: dates.checkOut,
      };

      await saveStep(phoneNumber, 'STEP_PAYMENT_GATEWAY', {
        guestFullName: kyc.guestFullName,
        guestDocument: kyc.guestDocument,
        guestKycRaw: kyc.rawText,
        pendingBookingId: creation.bookingId,
        bookingCode: creation.bookingCode,
        bookingBreakdown: updatedBreakdown,
        invalidAttempts: 0,
      });
      session.currentStep = 'STEP_PAYMENT_GATEWAY';
      session.criteria.guestFullName = kyc.guestFullName;
      session.criteria.guestDocument = kyc.guestDocument;
      session.criteria.guestKycRaw = kyc.rawText;
      session.criteria.pendingBookingId = creation.bookingId;
      session.criteria.bookingCode = creation.bookingCode;
      session.criteria.bookingBreakdown = updatedBreakdown;

      const paymentInteractive = buildPaymentMethodInteractive(accounts);
      return {
        nextStep: 'STEP_PAYMENT_GATEWAY',
        textMessage: getStepMessage(
          'STEP_PAYMENT_GATEWAY',
          session,
          paymentInteractive ? undefined : formatCustodyAccountsMessage(accounts)
        ),
        interactive: paymentInteractive,
      };
    }

    case 'STEP_PAYMENT_GATEWAY': {
      const accounts = await getAccountsFn();
      const depositUsd = session.criteria.bookingBreakdown?.deposit20 ?? 0;
      const hasBinance = Boolean(
        accounts.binance && accounts.binance.enabled !== false && accounts.binance.emailOrId
      );

      if (
        rawClean === 'cambiar' ||
        rawClean.includes('otro metodo') ||
        rawClean.includes('cambiar metodo') ||
        rawClean === 'metodos'
      ) {
        return {
          nextStep: 'STEP_PAYMENT_GATEWAY',
          textMessage: getStepMessage('STEP_PAYMENT_GATEWAY', session),
          interactive: buildPaymentMethodInteractive(accounts),
        };
      }

      let chosenMethod: WhatsAppPaymentMethodKey | null = null;
      if (
        accounts.pagoMovil?.enabled !== false &&
        (rawClean === 'pay_pago_movil' ||
          rawClean === '1' ||
          rawClean.includes('pago movil') ||
          rawClean.includes('movil') ||
          rawClean.includes('bolivar'))
      ) {
        chosenMethod = 'pago_movil';
      } else if (
        hasBinance &&
        (rawClean === 'pay_binance' ||
          rawClean === '2' ||
          rawClean.includes('binance') ||
          rawClean.includes('usdt'))
      ) {
        chosenMethod = 'binance';
      } else if (
        accounts.zelle?.enabled !== false &&
        (rawClean === 'pay_zelle' ||
          rawClean === (hasBinance ? '3' : '2') ||
          rawClean.includes('zelle'))
      ) {
        chosenMethod = 'zelle';
      }

      if (chosenMethod) {
        await saveStep(phoneNumber, 'STEP_PAYMENT_GATEWAY', {
          selectedPaymentMethod: chosenMethod,
        });
        session.criteria.selectedPaymentMethod = chosenMethod;
        return {
          nextStep: 'STEP_PAYMENT_GATEWAY',
          textMessage: getStepMessage(
            'STEP_PAYMENT_GATEWAY',
            session,
            formatSinglePaymentMethodMessage(chosenMethod, accounts, depositUsd)
          ),
        };
      }

      const activeMethod = session.criteria.selectedPaymentMethod;
      if (activeMethod) {
        return {
          nextStep: 'STEP_PAYMENT_GATEWAY',
          textMessage:
            `📸 *Aún estamos esperando la captura o PDF de tu comprobante.*\n\n` +
            getStepMessage(
              'STEP_PAYMENT_GATEWAY',
              session,
              formatSinglePaymentMethodMessage(activeMethod, accounts, depositUsd)
            ),
        };
      }

      return {
        nextStep: 'STEP_PAYMENT_GATEWAY',
        textMessage:
          `👇 *Primero elige tu método de pago* (o envía directamente la captura/PDF si ya transferiste):\n\n` +
          getStepMessage('STEP_PAYMENT_GATEWAY', session),
        interactive: buildPaymentMethodInteractive(accounts),
      };
    }

    case 'STEP_BOOKING_COMPLETED': {
      return {
        nextStep: 'STEP_BOOKING_COMPLETED',
        textMessage: getStepMessage('STEP_BOOKING_COMPLETED', session),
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
          textMessage: getStepMessage('MAIN_MENU', session, undefined, features.bookingLookupMenu),
          interactive: buildMainMenuInteractive(session.senderName || '', features.bookingLookupMenu),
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
          textMessage: getStepMessage('MAIN_MENU', session, undefined, features.bookingLookupMenu),
          interactive: buildMainMenuInteractive(session.senderName || '', features.bookingLookupMenu),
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
        textMessage: getStepMessage('MAIN_MENU', session, undefined, features.bookingLookupMenu),
        interactive: buildMainMenuInteractive(session.senderName || '', features.bookingLookupMenu),
      };
    }
  }
}

