import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  isIgnorableJid,
  normalizePhoneToE164,
  sanitizeReference,
  toMetaRecipient,
  toWahaChatId,
} from '../normalize';
import { WahaProvider } from '../providers/WahaProvider';
import { MetaCloudProvider } from '../providers/MetaCloudProvider';
import {
  buildBookingConfirmedWhatsAppMessage,
  buildBookingRejectedWhatsAppMessage,
  notifyWhatsAppBookingConfirmed,
  notifyWhatsAppBookingRejected,
} from '../WhatsAppBookingNotifier';

describe('WhatsApp Normalize & Filters', () => {
  it('normaliza JID de WAHA y formato local venezolano a E.164', () => {
    expect(normalizePhoneToE164('584248680233@c.us')).toBe('+584248680233');
    expect(normalizePhoneToE164('04141234567')).toBe('+584141234567');
    expect(normalizePhoneToE164('+58 (412) 987-6543')).toBe('+584129876543');
  });

  it('descarta grupos, estados y @lid de WAHA', () => {
    expect(isIgnorableJid('120363022222@g.us')).toBe(true);
    expect(isIgnorableJid('status@broadcast')).toBe(true);
    expect(isIgnorableJid('10492837192@lid')).toBe(true);
    expect(normalizePhoneToE164('120363022222@g.us')).toBeNull();
    expect(normalizePhoneToE164('10492837192@lid')).toBeNull();
  });

  it('convierte E.164 a destinatarios de WAHA y Meta, y sanitiza referencias', () => {
    expect(toWahaChatId('+584248680233')).toBe('584248680233@c.us');
    expect(toMetaRecipient('+584248680233')).toBe('584248680233');
    expect(sanitizeReference(' ref: 0045-8912 ')).toBe('REF0045-8912');
  });
});

describe('WahaProvider', () => {
  const hmacKey = 'super-secret-waha-key';
  const provider = new WahaProvider({
    baseUrl: 'https://waha.venestay.test',
    apiKey: 'api-key-123',
    webhookHmacKey: hmacKey,
  });

  it('valida firma HMAC SHA-512 correctamente', () => {
    const payload = { event: 'message', payload: { id: 'm1', from: '584141234567@c.us' } };
    const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
    const validSig = crypto.createHmac('sha512', hmacKey).update(rawBody).digest('hex');

    expect(
      provider.verifySignature({
        headers: { 'x-webhook-hmac': validSig },
        rawBody,
        body: payload,
      })
    ).toBe(true);

    expect(
      provider.verifySignature({
        headers: { 'x-webhook-hmac': 'invalid-sig' },
        rawBody,
        body: payload,
      })
    ).toBe(false);

    expect(
      provider.verifySignature({
        headers: {},
        rawBody,
        body: payload,
      })
    ).toBe(false);
  });

  it('parsea un comprobante de imagen entrante e ignora fromMe y grupos', () => {
    const imageWebhook = {
      event: 'message',
      session: 'default',
      payload: {
        id: 'waha_msg_001',
        timestamp: 1731700000,
        from: '584141234567@c.us',
        to: '584248680233@c.us',
        fromMe: false,
        body: 'Aquí está mi pago',
        hasMedia: true,
        media: {
          url: '/api/files/waha_msg_001.jpg',
          mimetype: 'image/jpeg',
        },
        _data: { notifyName: 'Carlos' },
      },
    };

    const parsed = provider.parseIncomingWebhook(imageWebhook);
    expect(parsed).not.toBeNull();
    expect(parsed?.fromPhone).toBe('+584141234567');
    expect(parsed?.hasMedia).toBe(true);
    expect(parsed?.mediaType).toBe('image');
    expect(parsed?.mediaRef).toBe('/api/files/waha_msg_001.jpg');
    expect(parsed?.senderName).toBe('Carlos');

    // Ignorar fromMe=true
    expect(
      provider.parseIncomingWebhook({
        ...imageWebhook,
        payload: { ...imageWebhook.payload, fromMe: true },
      })
    ).toBeNull();

    // Ignorar grupos
    expect(
      provider.parseIncomingWebhook({
        ...imageWebhook,
        payload: { ...imageWebhook.payload, from: '999999@g.us' },
      })
    ).toBeNull();
  });

  it('resuelve @lid vía remoteJidAlt y conserva rawFromJid cuando no viene remoteJidAlt', () => {
    const lidWithAlt = {
      event: 'message',
      session: 'Default',
      payload: {
        id: 'waha_lid_001',
        from: '176823820378264@lid',
        fromMe: false,
        body: null,
        hasMedia: true,
        media: {
          url: 'http://localhost:3002/api/files/test.jpg',
          mimetype: 'image/jpeg',
          filename: null,
        },
        _data: {
          key: { remoteJidAlt: '5493487346268@s.whatsapp.net' },
        },
      },
    };
    const resolved = provider.parseIncomingWebhook(lidWithAlt);
    expect(resolved?.fromPhone).toBe('+5493487346268');
    expect(resolved?.body).toBe('');
    expect(resolved?.mediaType).toBe('image');

    const lidWithoutAlt = {
      event: 'message',
      session: 'Default',
      payload: {
        id: 'waha_lid_002',
        from: '176823820378264@lid',
        fromMe: false,
        hasMedia: false,
      },
    };
    const pendingResolution = provider.parseIncomingWebhook(lidWithoutAlt);
    expect(pendingResolution?.fromPhone).toBe('');
    expect(pendingResolution?.rawFromJid).toBe('176823820378264@lid');
  });
});

describe('MetaCloudProvider', () => {
  const appSecret = 'meta-app-secret-xyz';
  const provider = new MetaCloudProvider({
    accessToken: 'meta-token',
    phoneNumberId: '123456789',
    verifyToken: 'venestay-verify-2026',
    appSecret,
  });

  it('verifica challenge GET y firma X-Hub-Signature-256', () => {
    expect(
      provider.verifyWebhookChallenge('subscribe', 'venestay-verify-2026', 'challenge-ok')
    ).toBe('challenge-ok');
    expect(
      provider.verifyWebhookChallenge('subscribe', 'wrong-token', 'challenge-ok')
    ).toBeNull();

    const body = { object: 'whatsapp_business_account', entry: [] };
    const rawBody = Buffer.from(JSON.stringify(body), 'utf8');
    const sig = `sha256=${crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;

    expect(
      provider.verifySignature({
        headers: { 'x-hub-signature-256': sig },
        rawBody,
        body,
      })
    ).toBe(true);

    expect(
      provider.verifySignature({
        headers: { 'x-hub-signature-256': 'sha256=bad' },
        rawBody,
        body,
      })
    ).toBe(false);
  });

  it('parsea mensaje de imagen entrante de Graph API v21.0', () => {
    const metaPayload = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { display_phone_number: '584248680233', phone_number_id: '123456789' },
                contacts: [{ profile: { name: 'Ana' }, wa_id: '584241112233' }],
                messages: [
                  {
                    from: '584241112233',
                    id: 'wamid.HBgMNTg0MjQxMTEyMjMz',
                    timestamp: '1731700500',
                    type: 'image',
                    image: {
                      id: 'media-id-999',
                      mime_type: 'image/png',
                      caption: 'Comprobante Zelle',
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const parsed = provider.parseIncomingWebhook(metaPayload);
    expect(parsed).not.toBeNull();
    expect(parsed?.provider).toBe('meta');
    expect(parsed?.fromPhone).toBe('+584241112233');
    expect(parsed?.mediaType).toBe('image');
    expect(parsed?.mediaRef).toBe('media-id-999');
    expect(parsed?.mimeType).toBe('image/png');
    expect(parsed?.body).toBe('Comprobante Zelle');
  });
});

describe('WhatsAppBookingNotifier — Confirmación y Rechazo (SPEC-WHATSAPP-APPROVAL-NOTIFY-002)', () => {
  it('genera copy de confirmación sin enlace 404 y envía por adaptador cuando está habilitado', async () => {
    const msg = buildBookingConfirmedWhatsAppMessage({
      bookingId: 'bk_12345678',
      bookingCode: 'VEN-998877',
      guestName: 'Carlos Rodríguez',
      listingTitle: 'Apartamento Lechería',
      startDate: '2026-12-04',
      endDate: '2026-12-06',
      depositAmount: 28,
      remainingAmount: 112,
    });
    expect(msg).toContain('REF: VEN-998877');
    expect(msg).toContain('$28.00 USD');
    expect(msg).toContain('$112.00 USD');
    expect(msg).not.toContain('/booking/voucher/');

    const sendTextMessage = vi.fn(async () => true);
    const res = await notifyWhatsAppBookingConfirmed(
      {
        bookingId: 'bk_12345678',
        bookingCode: 'VEN-998877',
        guestPhone: '+584141234567',
      },
      {
        adapter: { name: 'waha', sendTextMessage },
        features: { autoPdfVoucher: true },
      }
    );
    expect(res).toEqual({ sent: true, provider: 'waha', toPhone: '+584141234567', withPdf: false });
    expect(sendTextMessage).toHaveBeenCalledTimes(1);
  });

  it('genera copy de rechazo con motivo y envía por adaptador sin lanzar excepciones', async () => {
    const msg = buildBookingRejectedWhatsAppMessage({
      bookingId: 'bk_12345678',
      bookingCode: 'VEN-998877',
      listingTitle: 'Apartamento Lechería',
      rejectionReason: 'Comprobante ilegible',
    });
    expect(msg).toContain('REF: VEN-998877');
    expect(msg).toContain('Comprobante ilegible');
    expect(msg).toContain('ASESOR');

    const sendTextMessage = vi.fn(async () => true);
    const res = await notifyWhatsAppBookingRejected(
      {
        bookingId: 'bk_12345678',
        bookingCode: 'VEN-998877',
        guestPhone: '+584141234567',
        rejectionReason: 'Comprobante ilegible',
      },
      {
        adapter: { name: 'waha', sendTextMessage },
        features: { autoPdfVoucher: true },
      }
    );
    expect(res).toEqual({ sent: true, provider: 'waha', toPhone: '+584141234567' });
    expect(sendTextMessage).toHaveBeenCalledTimes(1);
  });

  it('SPEC-AUTO-PDF-005: envía PDF adjunto vía sendDocumentMessage y hace fallback a texto si falla', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4 mock stay pdf');
    const sendDocumentMessage = vi.fn(async () => true);
    const sendTextMessage = vi.fn(async () => true);

    const okRes = await notifyWhatsAppBookingConfirmed(
      {
        bookingId: 'bk_pdf_01',
        bookingCode: 'VEN-PDF99',
        guestPhone: '+584141234567',
        pdfBuffer,
      },
      {
        adapter: { name: 'waha', sendTextMessage, sendDocumentMessage },
        features: { autoPdfVoucher: true },
      }
    );
    expect(okRes).toEqual({ sent: true, provider: 'waha', toPhone: '+584141234567', withPdf: true });
    expect(sendDocumentMessage).toHaveBeenCalledWith(
      '+584141234567',
      expect.objectContaining({
        filename: 'VeneStay-Reserva-VEN-PDF99.pdf',
        mimetype: 'application/pdf',
        base64: pdfBuffer.toString('base64'),
        caption: expect.stringContaining('REF: VEN-PDF99'),
      })
    );
    expect(sendTextMessage).not.toHaveBeenCalled();

    const failingDoc = vi.fn(async () => {
      throw new Error('WAHA sendFile timeout');
    });
    const fbRes = await notifyWhatsAppBookingConfirmed(
      {
        bookingId: 'bk_pdf_02',
        bookingCode: 'VEN-PDF99',
        guestPhone: '+584141234567',
        pdfBuffer,
      },
      {
        adapter: { name: 'waha', sendTextMessage, sendDocumentMessage: failingDoc },
        features: { autoPdfVoucher: true },
      }
    );
    expect(fbRes).toEqual({ sent: true, provider: 'waha', toPhone: '+584141234567', withPdf: false });
    expect(sendTextMessage).toHaveBeenCalledTimes(1);
  });
});
