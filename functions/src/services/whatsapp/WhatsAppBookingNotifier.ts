import * as functions from 'firebase-functions';
import { getWhatsAppBotFeatures, type WhatsAppBotFeatures } from './botFeatures';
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
}

export interface BookingNotifierDeps {
  adapter?: Pick<WhatsAppProviderAdapter, 'name' | 'sendTextMessage'>;
  features?: Partial<WhatsAppBotFeatures>;
}

export type BookingNotificationResult =
  | { sent: true; provider: string; toPhone: string }
  | { sent: false; reason: 'FEATURE_DISABLED' | 'MISSING_PHONE' | 'MISSING_ADAPTER' | 'SEND_FAILED' };

export function buildBookingConfirmedWhatsAppMessage(
  booking: ConfirmedBookingNotificationData
): string {
  const refCode = booking.bookingCode || booking.bookingId.slice(0, 8).toUpperCase();
  const title = booking.listingTitle || 'Alojamiento VeneStay Lechería';
  const dates =
    booking.startDate && booking.endDate
      ? `${booking.startDate} al ${booking.endDate}`
      : 'Confirmadas en tu comprobante';
  const deposit = typeof booking.depositAmount === 'number' ? booking.depositAmount.toFixed(2) : '0.00';
  const remaining =
    typeof booking.remainingAmount === 'number' ? booking.remainingAmount.toFixed(2) : '0.00';
  const guestLine = booking.guestName ? `• *Titular:* ${booking.guestName}\n` : '';
  const voucherUrl = `https://www.venestay.com/booking/voucher/${encodeURIComponent(refCode)}`;

  return (
    `🎉 *¡Tu Reserva en VeneStay está Confirmada!*\n\n` +
    `• *Código Oficial:* \`REF: ${refCode}\`\n` +
    `• *Estado:* 🟢 Confirmada (Anticipo 20% verificado en Custodia)\n` +
    guestLine +
    `• *Propiedad:* ${title}\n` +
    `• *Fechas:* ${dates}\n` +
    `• *Anticipo 20% recibido:* $${deposit} USD\n` +
    `• *Saldo 80% al Check-in:* $${remaining} USD\n\n` +
    `📄 *Comprobante Oficial:*\n` +
    `👉 ${voucherUrl}\n\n` +
    `_Gracias por reservar con VeneStay. Escribe ASESOR si necesitas apoyo para tu llegada._`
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

  if (!deps.adapter) {
    return { sent: false, reason: 'MISSING_ADAPTER' };
  }

  const text = buildBookingConfirmedWhatsAppMessage(booking);

  try {
    await deps.adapter.sendTextMessage(toPhone, text);
    return { sent: true, provider: deps.adapter.name, toPhone };
  } catch (err) {
    functions.logger.warn('WhatsAppBookingNotifier: fallo al enviar confirmación (no bloqueante)', {
      bookingId: booking.bookingId,
      toPhone,
      provider: deps.adapter.name,
      error: err instanceof Error ? err.message : String(err),
    });
    return { sent: false, reason: 'SEND_FAILED' };
  }
}
