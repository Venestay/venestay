import * as functions from 'firebase-functions';
import { APP_BASE_URL_PRODUCTION } from '../../templates/email-layout';
import { getWhatsAppBotFeatures, type WhatsAppBotFeatures } from './botFeatures';
import { normalizePhoneToE164 } from './normalize';
import type { WhatsAppProviderAdapter } from './types';
import { resolveActiveWhatsAppAdapter } from './WhatsAppBookingNotifier';

const MAX_CHAT_PREVIEW_LENGTH = 300;
const MAX_GUEST_MESSAGE_LENGTH = 400;

export interface OpsBookingRequestAlertData {
  bookingId: string;
  bookingCode?: string;
  guestName?: string;
  guestMessage?: string;
  listingTitle?: string;
  startDate?: string;
  endDate?: string;
  guests?: number;
  totalPrice?: number;
  appBaseUrl?: string;
}

export interface OpsWebChatAlertData {
  bookingId: string;
  bookingCode?: string;
  senderName: string;
  recipientName: string;
  listingTitle: string;
  messageText: string;
  appBaseUrl?: string;
}

export interface OpsAlertNotifierDeps {
  adapter?: Pick<WhatsAppProviderAdapter, 'name' | 'sendTextMessage'>;
  features?: Partial<WhatsAppBotFeatures>;
  recipients?: string[];
  env?: NodeJS.ProcessEnv;
}

export type OpsAlertResult =
  | { sent: true; provider: string; sentTo: string[]; failedTo: string[] }
  | {
      sent: false;
      reason: 'FEATURE_DISABLED' | 'MISSING_RECIPIENTS' | 'MISSING_ADAPTER' | 'SEND_FAILED';
      failedTo?: string[];
    };

/**
 * Parsea, normaliza a E.164 y deduplica la lista de teléfonos de alerta operativa
 * desde una cadena separada por comas (ej. env `WA_OPS_ALERT_PHONES`).
 */
export function parseOpsAlertPhones(raw: string | undefined): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const seen = new Set<string>();
  const phones: string[] = [];

  for (const part of raw.split(',')) {
    const normalized = normalizePhoneToE164(part.trim());
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      phones.push(normalized);
    }
  }

  return phones;
}

function resolveBaseUrl(appBaseUrl?: string): string {
  const trimmed = (appBaseUrl || '').trim().replace(/\/+$/, '');
  return trimmed || APP_BASE_URL_PRODUCTION;
}

function formatRefCode(bookingId: string, bookingCode?: string): string {
  const code = (bookingCode || '').trim();
  return code || bookingId.slice(0, 8).toUpperCase();
}

function truncatePreview(text: string, maxLen = MAX_CHAT_PREVIEW_LENGTH): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

export function buildOpsBookingRequestAlertMessage(data: OpsBookingRequestAlertData): string {
  const refCode = formatRefCode(data.bookingId, data.bookingCode);
  const title = (data.listingTitle || '').trim() || 'Propiedad VeneStay';
  const guest = (data.guestName || '').trim() || 'Huésped Web';
  const dates =
    data.startDate && data.endDate
      ? `${data.startDate} al ${data.endDate}`
      : 'Por confirmar';
  const guestsLine =
    typeof data.guests === 'number' && data.guests > 0
      ? `• *Huéspedes:* ${data.guests}\n`
      : '';
  const totalLine =
    typeof data.totalPrice === 'number' && Number.isFinite(data.totalPrice)
      ? `• *Total estimado:* $${data.totalPrice.toFixed(2)} USD\n`
      : '';
  const cleanedGuestMessage = (data.guestMessage || '').trim();
  const messageLine = cleanedGuestMessage
    ? `• *Mensaje del huésped:* "${truncatePreview(cleanedGuestMessage, MAX_GUEST_MESSAGE_LENGTH)}"\n`
    : '';
  const dashboardUrl = `${resolveBaseUrl(data.appBaseUrl)}/dashboard`;

  return (
    `🔔 *Nueva Solicitud de Reserva Web — VeneStay*\n\n` +
    `• *Código:* \`REF: ${refCode}\`\n` +
    `• *Huésped:* ${guest}\n` +
    `• *Propiedad:* ${title}\n` +
    `• *Fechas:* ${dates}\n` +
    guestsLine +
    totalLine +
    messageLine +
    `\n👉 *Gestionar en Dashboard:*\n${dashboardUrl}`
  );
}

export function buildOpsWebChatAlertMessage(data: OpsWebChatAlertData): string {
  const refCode = formatRefCode(data.bookingId, data.bookingCode);
  const title = (data.listingTitle || '').trim() || 'Propiedad VeneStay';
  const sender = (data.senderName || '').trim() || 'Usuario';
  const preview = truncatePreview(data.messageText || '');
  const chatUrl = `${resolveBaseUrl(data.appBaseUrl)}/mis-viajes?booking=${encodeURIComponent(data.bookingId)}&tab=chat`;

  return (
    `💬 *Nuevo Mensaje en Chat Web — VeneStay*\n\n` +
    `• *Código:* \`REF: ${refCode}\`\n` +
    `• *De:* ${sender}\n` +
    `• *Propiedad:* ${title}\n` +
    `• *Mensaje:* "${preview}"\n\n` +
    `👉 *Responder en VeneStay:*\n${chatUrl}`
  );
}

async function dispatchOpsAlert(
  text: string,
  context: { event: 'booking_request' | 'web_chat'; bookingId: string },
  deps: OpsAlertNotifierDeps = {}
): Promise<OpsAlertResult> {
  const env = deps.env ?? process.env;
  const features = getWhatsAppBotFeatures(deps.features, env);
  if (!features.opsWhatsAppAlerts) {
    return { sent: false, reason: 'FEATURE_DISABLED' };
  }

  const rawRecipients = deps.recipients ?? parseOpsAlertPhones(env.WA_OPS_ALERT_PHONES);
  const recipients = Array.from(
    new Set(
      rawRecipients
        .map((p) => normalizePhoneToE164(p))
        .filter((p): p is string => Boolean(p))
    )
  );

  if (recipients.length === 0) {
    return { sent: false, reason: 'MISSING_RECIPIENTS' };
  }

  const adapter = deps.adapter ?? resolveActiveWhatsAppAdapter();
  if (!adapter) {
    return { sent: false, reason: 'MISSING_ADAPTER' };
  }

  const sentTo: string[] = [];
  const failedTo: string[] = [];

  for (const toPhone of recipients) {
    try {
      await adapter.sendTextMessage(toPhone, text);
      sentTo.push(toPhone);
    } catch (err) {
      failedTo.push(toPhone);
      functions.logger.warn('WhatsAppOpsAlertNotifier: fallo al enviar alerta operativa (no bloqueante)', {
        event: context.event,
        bookingId: context.bookingId,
        toPhone,
        provider: adapter.name,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (sentTo.length === 0) {
    return { sent: false, reason: 'SEND_FAILED', failedTo };
  }

  return { sent: true, provider: adapter.name, sentTo, failedTo };
}

/**
 * Envía alerta operativa por WhatsApp (WAHA / Meta) al recibirse una nueva solicitud
 * de reserva web (`PENDING_APPROVAL`). Controlado por `WA_OPS_ALERTS_ENABLED`.
 * Nunca lanza excepción.
 */
export async function notifyOpsNewBookingRequest(
  data: OpsBookingRequestAlertData,
  deps: OpsAlertNotifierDeps = {}
): Promise<OpsAlertResult> {
  const text = buildOpsBookingRequestAlertMessage(data);
  return dispatchOpsAlert(text, { event: 'booking_request', bookingId: data.bookingId }, deps);
}

/**
 * Envía alerta operativa por WhatsApp (WAHA / Meta) al recibirse el primer mensaje
 * en el chat web de una reserva. Controlado por `WA_OPS_ALERTS_ENABLED`.
 * Nunca lanza excepción.
 */
export async function notifyOpsNewWebChatMessage(
  data: OpsWebChatAlertData,
  deps: OpsAlertNotifierDeps = {}
): Promise<OpsAlertResult> {
  const text = buildOpsWebChatAlertMessage(data);
  return dispatchOpsAlert(text, { event: 'web_chat', bookingId: data.bookingId }, deps);
}
