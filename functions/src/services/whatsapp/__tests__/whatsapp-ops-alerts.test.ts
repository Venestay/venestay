import { describe, expect, it, vi } from 'vitest';
import {
  buildOpsBookingRequestAlertMessage,
  buildOpsWebChatAlertMessage,
  notifyOpsNewBookingRequest,
  notifyOpsNewWebChatMessage,
  parseOpsAlertPhones,
} from '../WhatsAppOpsAlertNotifier';

describe('WhatsAppOpsAlertNotifier (SPEC-WHATSAPP-OPS-ALERTS-001)', () => {
  describe('parseOpsAlertPhones', () => {
    it('normaliza, filtra inválidos y deduplica teléfonos E.164', () => {
      const phones = parseOpsAlertPhones(
        ' +5493487346268, 04248680233, +5493487346268, 120363@g.us, invalid, '
      );
      expect(phones).toEqual(['+5493487346268', '+584248680233']);
    });

    it('retorna arreglo vacío si la variable está vacía o undefined', () => {
      expect(parseOpsAlertPhones(undefined)).toEqual([]);
      expect(parseOpsAlertPhones('   ')).toEqual([]);
    });
  });

  describe('buildOpsBookingRequestAlertMessage', () => {
    it('incluye REF, huésped, propiedad, fechas, huéspedes, total, mensaje y link al Dashboard', () => {
      const text = buildOpsBookingRequestAlertMessage({
        bookingId: 'bk_1234567890',
        bookingCode: 'VEN-778899',
        guestName: 'María Gómez',
        guestMessage: 'Hola, viajamos en familia y llegamos a las 3pm.',
        listingTitle: 'Apto. Marina del Rey',
        startDate: '2026-12-10',
        endDate: '2026-12-14',
        guests: 4,
        totalPrice: 320,
        appBaseUrl: 'https://venestay.com/',
      });

      expect(text).toContain('REF: VEN-778899');
      expect(text).toContain('María Gómez');
      expect(text).toContain('Apto. Marina del Rey');
      expect(text).toContain('2026-12-10 al 2026-12-14');
      expect(text).toContain('4');
      expect(text).toContain('$320.00 USD');
      expect(text).toContain('• *Mensaje del huésped:* "Hola, viajamos en familia y llegamos a las 3pm."');
      expect(text).toContain('https://venestay.com/dashboard');
    });

    it('recorta guestMessage largo a 400 caracteres y lo omite si viene vacío', () => {
      const longMsg = 'X'.repeat(450);
      const withLong = buildOpsBookingRequestAlertMessage({
        bookingId: 'bk_long',
        guestMessage: longMsg,
      });
      expect(withLong).toContain('• *Mensaje del huésped:* "');
      expect(withLong).toContain('…');

      const withoutMsg = buildOpsBookingRequestAlertMessage({
        bookingId: 'bk_empty',
        guestMessage: '   ',
      });
      expect(withoutMsg).not.toContain('Mensaje del huésped');
    });
  });

  describe('buildOpsWebChatAlertMessage', () => {
    it('incluye REF, remitente, propiedad, extracto recortado y deep link al chat', () => {
      const longMessage = 'A'.repeat(350);
      const text = buildOpsWebChatAlertMessage({
        bookingId: 'bk_chat_01',
        bookingCode: 'VEN-112233',
        senderName: 'Carlos Pérez',
        recipientName: 'Anfitrión',
        listingTitle: 'Suite Playa Lido',
        messageText: longMessage,
        appBaseUrl: 'https://venestay.com',
      });

      expect(text).toContain('REF: VEN-112233');
      expect(text).toContain('Carlos Pérez');
      expect(text).toContain('Suite Playa Lido');
      expect(text).toContain('…');
      expect(text).toContain('https://venestay.com/mis-viajes?booking=bk_chat_01&tab=chat');
    });
  });

  describe('notifyOpsNewBookingRequest & notifyOpsNewWebChatMessage', () => {
    it('retorna FEATURE_DISABLED cuando WA_OPS_ALERTS_ENABLED está apagado', async () => {
      const sendTextMessage = vi.fn();
      const res = await notifyOpsNewBookingRequest(
        { bookingId: 'bk_1' },
        {
          adapter: { name: 'waha', sendTextMessage },
          env: { WA_OPS_ALERTS_ENABLED: 'false', WA_OPS_ALERT_PHONES: '+5493487346268' },
        }
      );

      expect(res).toEqual({ sent: false, reason: 'FEATURE_DISABLED' });
      expect(sendTextMessage).not.toHaveBeenCalled();
    });

    it('retorna MISSING_RECIPIENTS si no hay teléfonos configurados', async () => {
      const sendTextMessage = vi.fn();
      const res = await notifyOpsNewWebChatMessage(
        {
          bookingId: 'bk_2',
          senderName: 'Luis',
          recipientName: 'Host',
          listingTitle: 'Casa Sol',
          messageText: 'Hola!',
        },
        {
          adapter: { name: 'waha', sendTextMessage },
          env: { WA_OPS_ALERTS_ENABLED: 'true', WA_OPS_ALERT_PHONES: '' },
        }
      );

      expect(res).toEqual({ sent: false, reason: 'MISSING_RECIPIENTS' });
      expect(sendTextMessage).not.toHaveBeenCalled();
    });

    it('envía alerta de nueva reserva al número configurado por WAHA', async () => {
      const sendTextMessage = vi.fn().mockResolvedValue(undefined);
      const res = await notifyOpsNewBookingRequest(
        {
          bookingId: 'bk_ok_1',
          bookingCode: 'VEN-900001',
          guestName: 'Ana',
          listingTitle: 'Villa Caribe',
          startDate: '2026-12-20',
          endDate: '2026-12-23',
          guests: 2,
          totalPrice: 240,
        },
        {
          adapter: { name: 'waha', sendTextMessage },
          env: {
            WA_OPS_ALERTS_ENABLED: 'true',
            WA_OPS_ALERT_PHONES: '+5493487346268',
          },
        }
      );

      expect(res).toEqual({
        sent: true,
        provider: 'waha',
        sentTo: ['+5493487346268'],
        failedTo: [],
      });
      expect(sendTextMessage).toHaveBeenCalledTimes(1);
      expect(sendTextMessage).toHaveBeenCalledWith(
        '+5493487346268',
        expect.stringContaining('REF: VEN-900001')
      );
    });

    it('no lanza excepción si WAHA falla y retorna SEND_FAILED (no bloqueante)', async () => {
      const sendTextMessage = vi.fn().mockRejectedValue(new Error('WAHA timeout'));
      const res = await notifyOpsNewWebChatMessage(
        {
          bookingId: 'bk_err_1',
          senderName: 'Pedro',
          recipientName: 'Host',
          listingTitle: 'Apto. El Morro',
          messageText: '¿Tienen planta eléctrica?',
        },
        {
          adapter: { name: 'waha', sendTextMessage },
          env: {
            WA_OPS_ALERTS_ENABLED: 'true',
            WA_OPS_ALERT_PHONES: '+5493487346268',
          },
        }
      );

      expect(res).toEqual({
        sent: false,
        reason: 'SEND_FAILED',
        failedTo: ['+5493487346268'],
      });
    });

    it('reporta éxito parcial si uno de dos destinatarios falla', async () => {
      const sendTextMessage = vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('network error'));

      const res = await notifyOpsNewWebChatMessage(
        {
          bookingId: 'bk_partial',
          senderName: 'Sofía',
          recipientName: 'Host',
          listingTitle: 'Penthouse Lechería',
          messageText: 'Buenas tardes',
        },
        {
          adapter: { name: 'waha', sendTextMessage },
          env: {
            WA_OPS_ALERTS_ENABLED: 'true',
            WA_OPS_ALERT_PHONES: '+5493487346268,+584248680233',
          },
        }
      );

      expect(res).toEqual({
        sent: true,
        provider: 'waha',
        sentTo: ['+5493487346268'],
        failedTo: ['+584248680233'],
      });
    });
  });
});
