/**
 * SPEC-WHATSAPP-BOT-INTERACTIVE-003
 *
 * Generador centralizado de configuraciones de mensajes interactivos nativos de WhatsApp.
 * Lee los Content SIDs desde variables de entorno / Firebase Secrets.
 * Si no existe un SID configurado, retorna `undefined` y el dispatcher usa el fallback de texto TwiML.
 *
 * Registro de Content SIDs (registrar en Twilio Console > Content > Templates):
 *   - TWILIO_CS_MAIN_MENU     → twilio/quick-reply   | 3 botones: Disponibilidad, Mi Reserva, Asesor
 *   - TWILIO_CS_STEP1_DATES   → twilio/list-picker   | 4 opciones de fecha
 *   - TWILIO_CS_STEP2_CAP     → twilio/quick-reply   | 3 botones: 1-2, 3-4, 5-8 personas
 *   - TWILIO_CS_PRICE_1_2     → twilio/quick-reply   | 2 botones de precio (cap 1-2)
 *   - TWILIO_CS_PRICE_3_4     → twilio/quick-reply   | 2 botones de precio (cap 3-4)
 *   - TWILIO_CS_PRICE_5_8     → twilio/quick-reply   | 2 botones de precio (cap 5-8)
 *   - TWILIO_CS_RESULT        → twilio/quick-reply   | 2 botones: Nueva Consulta, Menú Principal
 */

import { BotInteractiveConfig, WhatsAppCapacityKey } from './types';
import { computeWeekendRange } from './datePicker';

// ============================================================
// SIDs Registrados en Twilio Content Builder (VeneStay)
// ============================================================
const DEFAULT_CONTENT_SIDS: Record<string, string> = {
  TWILIO_CS_MAIN_MENU: 'HX9141115a0a1e7141aad23e26df022d80',
  TWILIO_CS_STEP1_DATES: 'HX635c1d9532370cadc195f8064a0c9c84',
  TWILIO_CS_STEP2_CAP: 'HX8f98760118b80a4ac932672a1d9c4bc4',
  TWILIO_CS_PRICE_1_2: 'HX7d1788ba93bf2d43fc39fcb90ed225ad',
  TWILIO_CS_PRICE_3_4: 'HXc938dd6c0c4b810a66c354dee595b578',
  TWILIO_CS_PRICE_5_8: 'HX22c5bc78339365e53d8d26be2f9fe656',
  TWILIO_CS_RESULT: 'HX616d60b5aab191c6d778b40267b2e170',
};

// ============================================================
// Helper: lectura segura de env vars con fallback a constantes
// ============================================================
function getSid(envKey: string): string | undefined {
  const envVal = process.env[envKey]?.trim();
  if (envVal && envVal.startsWith('HX')) return envVal;
  return DEFAULT_CONTENT_SIDS[envKey];
}


// ============================================================
// Generadores por paso del Wizard
// ============================================================

/**
 * Menú Principal (Home)
 * Componente: quick-reply | 3 botones (límite máximo de Meta)
 */
export function buildMainMenuInteractive(senderName: string): BotInteractiveConfig | undefined {
  const contentSid = getSid('TWILIO_CS_MAIN_MENU');
  if (!contentSid) return undefined;

  return {
    contentSid,
    contentVariables: { '1': senderName || 'Huésped' },
    interactiveType: 'quick-reply',
    buttons: [
      { id: 'btn_availability', title: '🏖️ Consultar Disponibilidad' },
      { id: 'btn_booking',      title: '📅 Estado de Mi Reserva'     },
      { id: 'btn_agent',        title: '👤 Hablar con un Asesor'     },
    ],
  };
}

/**
 * Paso 1 — Fechas de Estadía
 * Componente: list-picker | 4 opciones
 * (Meta prohíbe >3 opciones en quick-reply, list-picker soporta hasta 10)
 */
export function buildStep1DatesInteractive(): BotInteractiveConfig | undefined {
  const contentSid = getSid('TWILIO_CS_STEP1_DATES');
  if (!contentSid) return undefined;

  const thisWeekend = computeWeekendRange('this_weekend');
  const nextWeekend = computeWeekendRange('next_weekend');

  return {
    contentSid,
    interactiveType: 'list-picker',
    listSections: [
      {
        title: 'Selecciona tu período de estadía',
        rows: [
          {
            id: 'date_weekend',
            title: '🏖️ Este fin de semana',
            description: thisWeekend.label,
          },
          {
            id: 'date_next_weekend',
            title: '🗓️ Próximo fin de semana',
            description: nextWeekend.label,
          },
          {
            id: 'date_exact_picker',
            title: '📅 Elegir fechas exactas',
            description: 'Toca mes, día de llegada y noches',
          },
          {
            id: 'date_flexible',
            title: '🌴 Fechas flexibles',
            description: 'Sin fecha fija por ahora',
          },
        ],
      },
    ],
  };
}

/**
 * Paso 2 — Capacidad del Apartamento
 * Componente: quick-reply | 3 botones
 */
export function buildStep2CapacityInteractive(): BotInteractiveConfig | undefined {
  const contentSid = getSid('TWILIO_CS_STEP2_CAP');
  if (!contentSid) return undefined;

  return {
    contentSid,
    interactiveType: 'quick-reply',
    buttons: [
      { id: 'cap_1_2', title: '👤 1 a 2 Personas' },
      { id: 'cap_3_4', title: '👨‍👩‍👧 3 a 4 Personas' },
      { id: 'cap_5_8', title: '🎉 5 a 8 Personas'  },
    ],
  };
}

/**
 * Paso 3 — Rango de Precios
 * Componente: quick-reply | 2 botones dinámicos según capacidad
 * Requiere 3 plantillas distintas en Twilio (una por segmento de capacidad)
 * porque los títulos de botones son estáticos en Meta.
 */
export function buildStep3PriceInteractive(
  capacityKey: WhatsAppCapacityKey
): BotInteractiveConfig | undefined {
  const sidMap: Record<WhatsAppCapacityKey, string> = {
    '1-2': 'TWILIO_CS_PRICE_1_2',
    '3-4': 'TWILIO_CS_PRICE_3_4',
    '5-8': 'TWILIO_CS_PRICE_5_8',
  };

  const contentSid = getSid(sidMap[capacityKey]);
  if (!contentSid) return undefined;

  const buttonsMap: Record<WhatsAppCapacityKey, Array<{ id: string; title: string }>> = {
    '1-2': [
      { id: 'price_1_eco',  title: '💵 $50 - $65'   },
      { id: 'price_1_mid',  title: '💵 $70 - $95'   },
      { id: 'price_1_high', title: '💵 $100 - $140' },
    ],
    '3-4': [
      { id: 'price_2_eco',  title: '💵 $50 - $70'   },
      { id: 'price_2_mid',  title: '💵 $75 - $95'   },
      { id: 'price_2_high', title: '💵 $100 - $140' },
    ],
    '5-8': [
      { id: 'price_3_eco',  title: '💵 $65 - $95'   },
      { id: 'price_3_mid',  title: '💵 $100 - $150' },
      { id: 'price_3_high', title: '💵 $160 - $300' },
    ],
  };

  return {
    contentSid,
    interactiveType: 'quick-reply',
    buttons: buttonsMap[capacityKey],
  };
}

/**
 * Paso 4 — Post-resultado (acciones tras recibir la propiedad)
 * Componente: quick-reply | 3 botones (Nueva Consulta, Asesor, Menú)
 */
export function buildStep4ResultInteractive(hasMoreOptions = false): BotInteractiveConfig | undefined {
  const contentSid = getSid('TWILIO_CS_RESULT');
  if (!contentSid) return undefined;

  const buttons: Array<{ id: string; title: string }> = [
    { id: 'btn_reserve_now', title: '🚀 Reservar Ahora (20%)' },
    ...(hasMoreOptions ? [{ id: 'btn_next_option', title: '🔄 Ver otra opción' }] : []),
    { id: 'btn_availability', title: '🏖️ Nueva Consulta'   },
    { id: 'btn_advisor',      title: '👤 Hablar con Asesor' },
    { id: 'btn_menu',         title: '🏠 Menú Principal'    },
  ];

  return {
    contentSid,
    interactiveType: 'quick-reply',
    buttons,
  };
}

