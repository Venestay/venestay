import * as functions from 'firebase-functions';
import { getWhatsAppBotFeatures, type WhatsAppBotFeatures } from './botFeatures';
import { MetaCloudProvider } from './providers/MetaCloudProvider';
import { WahaProvider } from './providers/WahaProvider';
import type { WhatsAppProviderAdapter } from './types';

export interface ConfirmedBookingNotificationData {
  bookingId: string;
  bookingCode?: string;
  guestPhone?: string;
  guestName?: string;
  listingTitle?: string;
  startDate?: string;
  endDate?: string;
  depositAmount?: number;
  remainingAmount?: number;
  pdfBuffer?: Buffer;
  pdfFilename?: string;
}

export interface RejectedBookingNotificationData {
  bookingId: string;
  bookingCode?: string;
  guestPhone?: string;
  listingTitle?: string;
  rejectionReason?: string;
}

export interface BookingNotifierDeps {
  adapter?: Pick<WhatsAppProviderAdapter, 'name' | 'sendTextMessage' | 'sendDocumentMessage'>;
  features?: Partial<WhatsAppBotFeatures>;
}

export type BookingNotificationResult =
  | { sent: true; provider: string; toPhone: string; withPdf?: boolean }
  | { sent: false; reason: 'FEATURE_DISABLED' | 'MISSING_PHONE' | 'MISSING_ADAPTER' | 'SEND_FAILED' };

/**
 * Resuelve el adaptador WhatsApp configurado en las variables de entorno del runtime.
 * Retorna undefined si no hay credenciales configuradas (modo seguro no bloqueante).
 */
export function resolveActiveWhatsAppAdapter(): WhatsAppProviderAdapter | undefined {
  const provider = (process.env.WHATSAPP_PROVIDER || 'waha').trim().toLowerCase();
  const allowInsecureDev =
    process.env.FUNCTIONS_EMULATOR === 'true' || process.env.NODE_ENV === 'test';

  if (provider === 'meta') {
    const accessToken = (process.env.META_ACCESS_TOKEN || '').trim();
    const phoneNumberId = (process.env.META_PHONE_NUMBER_ID || '').trim();
    if (!accessToken || !phoneNumberId) return undefined;
    return new MetaCloudProvider({
      accessToken,
      phoneNumberId,
      verifyToken: process.env.META_VERIFY_TOKEN || '',
      appSecret: process.env.META_APP_SECRET,
      allowInsecureDev,
    });
  }

  const baseUrl = (process.env.WAHA_BASE_URL || '').trim();
  const apiKey = (process.env.WAHA_API_KEY || '').trim();
  if (!baseUrl || !apiKey) return undefined;

  return new WahaProvider({
    baseUrl,
    apiKey,
    webhookHmacKey: process.env.WAHA_WEBHOOK_HMAC_KEY,
    session: process.env.WAHA_SESSION || 'default',
    allowInsecureDev,
  });
}

export function buildBookingConfirmedWhatsAppMessage(
  booking: ConfirmedBookingNotificationData
): string {
  const refCode = booking.bookingCode || booking.bookingId.slice(0, 8).toUpperCase();
  const title = booking.listingTitle || 'Alojamiento VeneStay Lechería';
  const dates =
    booking.startDate && booking.endDate
      ? `${booking.startDate} al ${booking.endDate}`
      : 'Confirmadas en tu reserva';
  const deposit = typeof booking.depositAmount === 'number' ? booking.depositAmount.toFixed(2) : '0.00';
  const remaining =
    typeof booking.remainingAmount === 'number' ? booking.remainingAmount.toFixed(2) : '0.00';
  const guestLine = booking.guestName ? `• *Titular:* ${booking.guestName}\n` : '';

  return (
    `🎉 *¡Tu Reserva en VeneStay está Confirmada!*\n\n` +
    `• *Código Oficial:* \`REF: ${refCode}\`\n` +
    `• *Estado:* 🟢 Confirmada (Anticipo 20% verificado en Custodia)\n` +
    guestLine +
    `• *Propiedad:* ${title}\n` +
    `• *Fechas:* ${dates}\n` +
    `• *Anticipo 20% recibido:* $${deposit} USD\n` +
    `• *Saldo 80% al Check-in:* $${remaining} USD\n\n` +
    `📍 *Siguiente paso:*\n` +
    `Un asesor te enviará la ubicación exacta y las instrucciones de check-in antes de tu llegada.\n\n` +
    `_Gracias por reservar con VeneStay. Escribe ASESOR si necesitas apoyo o MENU para volver al inicio._`
  );
}

export function buildBookingRejectedWhatsAppMessage(
  booking: RejectedBookingNotificationData
): string {
  const refCode = booking.bookingCode || booking.bookingId.slice(0, 8).toUpperCase();
  const title = booking.listingTitle || 'Alojamiento VeneStay Lechería';
  const reason =
    (booking.rejectionReason || '').trim() ||
    'El monto o la referencia no coincidieron con el anticipo esperado.';

  return (
    `⚠️ *No pudimos validar tu comprobante*\n\n` +
    `• *Código:* \`REF: ${refCode}\`\n` +
    `• *Propiedad:* ${title}\n` +
    `• *Motivo:* ${reason}\n\n` +
    `🔁 *¿Cómo resolverlo?*\n` +
    `• Si fue un error de captura, envía nuevamente el comprobante o escribe *ASESOR* para revisarlo juntos.\n` +
    `• Si deseas buscar otras fechas, escribe *MENU*.`
  );
}

/**
 * Notificador desmontable de confirmación de reserva vía WhatsApp (WAHA / Meta).
 * Controlado por el flag WA_BOT_AUTO_PDF (`autoPdfVoucher`). Nunca lanza excepción.
 */
export async function notifyWhatsAppBookingConfirmed(
  booking: ConfirmedBookingNotificationData,
  deps: BookingNotifierDeps = {}
): Promise<BookingNotificationResult> {
  const features = getWhatsAppBotFeatures(deps.features);
  if (!features.autoPdfVoucher) {
    return { sent: false, reason: 'FEATURE_DISABLED' };
  }

  const toPhone = (booking.guestPhone || '').trim();
  if (!toPhone) {
    return { sent: false, reason: 'MISSING_PHONE' };
  }

  const adapter = deps.adapter ?? resolveActiveWhatsAppAdapter();
  if (!adapter) {
    return { sent: false, reason: 'MISSING_ADAPTER' };
  }

  const text = buildBookingConfirmedWhatsAppMessage(booking);

  if (booking.pdfBuffer && booking.pdfBuffer.length > 0 && adapter.sendDocumentMessage) {
    const refCode = booking.bookingCode || booking.bookingId.slice(0, 8).toUpperCase();
    const filename = booking.pdfFilename || `VeneStay-Reserva-${refCode}.pdf`;
    try {
      await adapter.sendDocumentMessage(toPhone, {
        base64: booking.pdfBuffer.toString('base64'),
        filename,
        mimetype: 'application/pdf',
        caption: text,
      });
      return { sent: true, provider: adapter.name, toPhone, withPdf: true };
    } catch (pdfErr) {
      functions.logger.warn(
        'WhatsAppBookingNotifier: fallo al enviar PDF, activando fallback a texto (no bloqueante)',
        {
          bookingId: booking.bookingId,
          toPhone,
          provider: adapter.name,
          error: pdfErr instanceof Error ? pdfErr.message : String(pdfErr),
        }
      );
    }
  }

  try {
    await adapter.sendTextMessage(toPhone, text);
    return { sent: true, provider: adapter.name, toPhone, withPdf: false };
  } catch (err) {
    functions.logger.warn('WhatsAppBookingNotifier: fallo al enviar confirmación (no bloqueante)', {
      bookingId: booking.bookingId,
      toPhone,
      provider: adapter.name,
      error: err instanceof Error ? err.message : String(err),
    });
    return { sent: false, reason: 'SEND_FAILED' };
  }
}

/**
 * Notificador desmontable de rechazo de comprobante vía WhatsApp (WAHA / Meta).
 * Controlado por el flag WA_BOT_AUTO_PDF (`autoPdfVoucher`). Nunca lanza excepción.
 */
export async function notifyWhatsAppBookingRejected(
  booking: RejectedBookingNotificationData,
  deps: BookingNotifierDeps = {}
): Promise<BookingNotificationResult> {
  const features = getWhatsAppBotFeatures(deps.features);
  if (!features.autoPdfVoucher) {
    return { sent: false, reason: 'FEATURE_DISABLED' };
  }

  const toPhone = (booking.guestPhone || '').trim();
  if (!toPhone) {
    return { sent: false, reason: 'MISSING_PHONE' };
  }

  const adapter = deps.adapter ?? resolveActiveWhatsAppAdapter();
  if (!adapter) {
    return { sent: false, reason: 'MISSING_ADAPTER' };
  }

  const text = buildBookingRejectedWhatsAppMessage(booking);

  try {
    await adapter.sendTextMessage(toPhone, text);
    return { sent: true, provider: adapter.name, toPhone };
  } catch (err) {
    functions.logger.warn('WhatsAppBookingNotifier: fallo al enviar rechazo (no bloqueante)', {
      bookingId: booking.bookingId,
      toPhone,
      provider: adapter.name,
      error: err instanceof Error ? err.message : String(err),
    });
    return { sent: false, reason: 'SEND_FAILED' };
  }
}
