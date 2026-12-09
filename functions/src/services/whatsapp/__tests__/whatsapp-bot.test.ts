import { beforeEach, describe, expect, it, vi } from 'vitest';

// Evita inicializar firebase-admin/Firestore real: deduplicación en memoria
const processedIds = new Set<string>();
vi.mock('../../../config/db', () => ({
  DATABASE_ID: 'test-db',
  db: {
    collection: () => ({
      doc: (id: string) => ({
        create: async () => {
          if (processedIds.has(id)) {
            throw Object.assign(new Error('already exists'), { code: 6 });
          }
          processedIds.add(id);
        },
        get: async () => ({ exists: false, data: () => undefined }),
        set: async () => undefined,
      }),
    }),
  },
}));

vi.mock('firebase-functions', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { BotConversationGate, BotGateStore, hashBotText, parseAllowlist } from '../BotConversationGate';
import { HUMAN_HANDOFF_TEXT, UNSUPPORTED_MEDIA_TEXT, WhatsAppService } from '../WhatsAppService';
import { WahaProvider } from '../providers/WahaProvider';
import { WhatsAppPaymentIntake } from '../../payments/WhatsAppPaymentIntake';
import type { PaymentVisionOCR } from '../../ai/PaymentVisionOCR';
import type { BotStepResponse, SanitizedIncomingMessage } from '../../../whatsapp/types';

const GUEST = '+5493487346268';
const STRANGER = '+584141234567';

function memoryStore(): BotGateStore & { data: Map<string, Record<string, unknown>> } {
  const data = new Map<string, Record<string, unknown>>();
  return {
    data,
    async read(phone) {
      return data.get(phone) ?? null;
    },
    async merge(phone, patch) {
      data.set(phone, { ...(data.get(phone) ?? {}), ...patch });
    },
  };
}

let msgCounter = 0;
function incoming(from: string, body: string | null, extra: Record<string, unknown> = {}) {
  msgCounter += 1;
  return {
    event: 'message',
    session: 'Default',
    payload: {
      id: `in_${msgCounter}`,
      from: `${from.replace('+', '')}@c.us`,
      fromMe: false,
      body,
      hasMedia: false,
      _data: { notifyName: 'Huésped' },
      ...extra,
    },
  };
}

function outgoing(to: string, body: string, extra: Record<string, unknown> = {}) {
  msgCounter += 1;
  return {
    event: 'message.any',
    session: 'Default',
    payload: {
      id: `out_${msgCounter}`,
      from: '5493487725927@c.us',
      to: `${to.replace('+', '')}@c.us`,
      fromMe: true,
      body,
      hasMedia: false,
      ...extra,
    },
  };
}

function setup(botImpl?: (msg: SanitizedIncomingMessage) => BotStepResponse) {
  const store = memoryStore();
  const gate = new BotConversationGate({ allowlist: [GUEST], pauseHours: 12, store });
  const waha = new WahaProvider({ baseUrl: 'http://waha.test', apiKey: 'k', allowInsecureDev: true });
  const sent: Array<{ to: string; text: string }> = [];
  const sentPolls: Array<{ to: string; name: string; options: string[] }> = [];
  const sentLists: Array<{
    to: string;
    title: string;
    description?: string;
    button: string;
    rows: Array<{ rowId: string; title: string }>;
  }> = [];
  const sentImages: Array<{ to: string; url: string; caption?: string }> = [];
  vi.spyOn(waha, 'sendTextMessage').mockImplementation(async (to, text) => {
    sent.push({ to, text });
    return true;
  });
  const sendPollSpy = vi.spyOn(waha, 'sendPollMessage').mockImplementation(async (to, poll) => {
    sentPolls.push({ to, name: poll.name, options: poll.options });
    return true;
  });
  const sendListSpy = vi.spyOn(waha, 'sendListMessage').mockImplementation(async (to, list) => {
    sentLists.push({
      to,
      title: list.title,
      description: list.description,
      button: list.button,
      rows: list.sections.flatMap((s) => s.rows.map((r) => ({ rowId: r.rowId, title: r.title }))),
    });
    return true;
  });
  const sendImageSpy = vi.spyOn(waha, 'sendImageMessage').mockImplementation(async (to, image) => {
    sentImages.push({ to, url: image.url, caption: image.caption });
    return true;
  });

  const botProcessor = vi.fn(
    async (msg: SanitizedIncomingMessage): Promise<BotStepResponse> =>
      botImpl
        ? botImpl(msg)
        : { nextStep: 'MAIN_MENU', textMessage: `MENU PRINCIPAL para ${msg.phoneNumber}` }
  );

  const intake = { handleIncomingMessage: vi.fn(async () => ({ processed: false, action: 'IGNORED_NO_BOOKING' as const })) };

  const service = new WhatsAppService({
    wahaAdapter: waha,
    botProcessor,
    gate,
    intake: intake as unknown as WhatsAppPaymentIntake,
  });

  const call = (body: unknown) =>
    service.handleWebhook('waha', {
      headers: {},
      rawBody: Buffer.from(JSON.stringify(body)),
      body,
    });

  return { service, store, gate, sent, sentPolls, sentLists, sentImages, sendPollSpy, sendListSpy, sendImageSpy, botProcessor, intake, call };
}

describe('BotConversationGate helpers', () => {
  it('parsea allowlist a E.164 y es fail-closed si está vacía', () => {
    expect(parseAllowlist('+5493487346268, 04141234567;584248680233')).toEqual([
      '+5493487346268',
      '+584141234567',
      '+584248680233',
    ]);
    expect(parseAllowlist('')).toEqual([]);
    const gate = new BotConversationGate({ allowlist: [], store: memoryStore() });
    expect(gate.isAllowed(GUEST)).toBe(false);
  });

  it('hash ignora diferencias de CRLF y espacios finales', () => {
    expect(hashBotText('Hola\r\nMundo  ')).toBe(hashBotText('Hola\nMundo'));
  });
});

describe('WhatsAppService — Asistente VeneStay vía WAHA', () => {
  beforeEach(() => {
    processedIds.clear();
  });

  it('CA-1: responde a un número permitido con el asistente', async () => {
    const { call, sent, botProcessor } = setup();
    const res = await call(incoming(GUEST, 'hola'));

    expect(res.result?.action).toBe('BOT_REPLIED');
    expect(res.result?.nextStep).toBe('MAIN_MENU');
    expect(botProcessor).toHaveBeenCalledWith(
      expect.objectContaining({ phoneNumber: GUEST, body: 'hola', senderName: 'Huésped' })
    );
    expect(sent).toEqual([{ to: GUEST, text: `MENU PRINCIPAL para ${GUEST}` }]);
  });

  it('CA-1: ignora en silencio a números fuera de la allowlist', async () => {
    const { call, sent, botProcessor } = setup();
    const res = await call(incoming(STRANGER, 'hola'));

    expect(res.result?.action).toBe('IGNORED_NOT_ALLOWLISTED');
    expect(botProcessor).not.toHaveBeenCalled();
    expect(sent).toHaveLength(0);
  });

  it('descarta duplicados (eventos message + message.any con el mismo id)', async () => {
    const { call, sent } = setup();
    const body = incoming(GUEST, 'hola');
    await call(body);
    const dup = await call({ ...body, event: 'message.any' });

    expect(dup.body.duplicate).toBe(true);
    expect(sent).toHaveLength(1);
  });

  it('CA-3: el eco del propio bot no pausa el chat', async () => {
    const { call, sent } = setup();
    await call(incoming(GUEST, 'hola'));
    const echo = await call(outgoing(GUEST, sent[0].text));

    expect(echo.result?.action).toBe('IGNORED_BOT_ECHO');
    const next = await call(incoming(GUEST, '1'));
    expect(next.result?.action).toBe('BOT_REPLIED');
  });

  it('CA-3: mensajes fromMe con source=api se tratan como eco', async () => {
    const { call } = setup();
    const res = await call(outgoing(GUEST, 'Notificación automática', { source: 'api' }));
    expect(res.result?.action).toBe('IGNORED_BOT_ECHO');
  });

  it('CA-2: un operador humano pausa el bot hasta que el huésped escribe "menu"', async () => {
    const { call, sent, botProcessor } = setup();
    const takeover = await call(outgoing(GUEST, 'Hola, soy Rodrigo de VeneStay 👋'));
    expect(takeover.result?.action).toBe('OPERATOR_TAKEOVER');

    const paused = await call(incoming(GUEST, '¿Tienen disponible para el sábado?'));
    expect(paused.result?.action).toBe('IGNORED_BOT_PAUSED');
    expect(botProcessor).not.toHaveBeenCalled();
    expect(sent).toHaveLength(0);

    const resumed = await call(incoming(GUEST, 'Menú'));
    expect(resumed.result?.action).toBe('BOT_REPLIED');
    expect(sent).toHaveLength(1);
  });

  it('CA-4: pedir asesor envía aviso en el mismo chat y pausa el bot', async () => {
    const { call, sent, store } = setup(() => ({
      nextStep: 'HUMAN_AGENT',
      textMessage: 'Texto Twilio con wa.me/584248680233',
    }));

    const res = await call(incoming(GUEST, 'asesor'));
    expect(res.result?.action).toBe('BOT_REPLIED');
    expect(sent[0].text).toBe(HUMAN_HANDOFF_TEXT);
    expect(store.data.get(GUEST)?.pausedReason).toBe('HUMAN_REQUESTED');

    const after = await call(incoming(GUEST, 'hola?'));
    expect(after.result?.action).toBe('IGNORED_BOT_PAUSED');
  });

  it('responde "solo texto" ante audios o mensajes sin texto', async () => {
    const { call, sent, botProcessor } = setup();
    const res = await call(
      incoming(GUEST, null, {
        hasMedia: true,
        media: { url: 'http://waha.test/api/files/voice.ogg', mimetype: 'audio/ogg' },
      })
    );

    expect(res.result?.action).toBe('UNSUPPORTED_MEDIA_REPLIED');
    expect(sent[0].text).toBe(UNSUPPORTED_MEDIA_TEXT);
    expect(botProcessor).not.toHaveBeenCalled();
  });

  it('ficha de propiedad: omite la imagen y agrega opciones de cierre', async () => {
    const { call, sent } = setup(() => ({
      nextStep: 'STEP_4_RESULT_AND_URL',
      textMessage: '🏡 Ficha\n👉 https://venestay.com/listing/abc',
      mediaUrl: 'https://cdn.test/cover.jpg',
    }));

    await call(incoming(GUEST, '1'));
    expect(sent[0].text).toContain('https://venestay.com/listing/abc');
    expect(sent[0].text).toContain('Reservar Ahora (Anticipo 20%)');
    expect(sent[0].text).not.toContain('cover.jpg');
  });

  it('imágenes van al intake de pagos aunque el número no esté en la allowlist', async () => {
    const { call, intake, botProcessor } = setup();
    await call(
      incoming(STRANGER, null, {
        hasMedia: true,
        media: { url: 'http://waha.test/api/files/pago.jpg', mimetype: 'image/jpeg' },
      })
    );

    expect(intake.handleIncomingMessage).toHaveBeenCalledTimes(1);
    expect(botProcessor).not.toHaveBeenCalled();
  });

  it('CA-1: WahaProvider parsea poll.vote anidado, plano, @lid e ignora voto vacío', () => {
    const provider = new WahaProvider({ baseUrl: 'http://waha.test', apiKey: 'k', allowInsecureDev: true });

    const nested = provider.parseIncomingWebhook({
      event: 'poll.vote',
      session: 'Default',
      payload: {
        poll: { id: 'poll_1', to: '5493487346268@c.us' },
        vote: {
          id: 'vote_1',
          from: '5493487346268@c.us',
          fromMe: false,
          selectedOptions: ['🏖️ Consultar Disponibilidad'],
          timestamp: 1731700999,
        },
      },
    });
    expect(nested?.fromPhone).toBe(GUEST);
    expect(nested?.body).toBe('🏖️ Consultar Disponibilidad');
    expect(nested?.isPollVote).toBe(true);

    const flatLid = provider.parseIncomingWebhook({
      event: 'poll.vote',
      session: 'Default',
      payload: {
        id: 'vote_2',
        pollMessageId: 'poll_2',
        sender: '176823820378264@lid',
        selectedOptions: ['👤 1 a 2 Personas'],
      },
    });
    expect(flatLid?.fromPhone).toBe('');
    expect(flatLid?.rawFromJid).toBe('176823820378264@lid');
    expect(flatLid?.isPollVote).toBe(true);

    const emptyVote = provider.parseIncomingWebhook({
      event: 'poll.vote',
      session: 'Default',
      payload: {
        id: 'vote_3',
        sender: '5493487346268@c.us',
        selectedOptions: [],
      },
    });
    expect(emptyVote).toBeNull();
  });

  it('CA-1 (sendList): WahaProvider extrae selectedRowId de listResponseMessage', () => {
    const provider = new WahaProvider({ baseUrl: 'http://waha.test', apiKey: 'k', allowInsecureDev: true });
    const parsed = provider.parseIncomingWebhook({
      event: 'message',
      session: 'Default',
      payload: {
        id: 'list_reply_1',
        from: '5493487346268@c.us',
        fromMe: false,
        body: '🏖️ Consultar Disponibilidad\nBuscar por fechas, personas y presupuesto',
        hasMedia: false,
        _data: {
          message: {
            listResponseMessage: {
              singleSelectReply: { selectedRowId: 'btn_availability' },
            },
          },
        },
      },
    });
    expect(parsed?.selectedRowId).toBe('btn_availability');
  });

  it('CA-2 & CA-3 (sendList): envía lista desplegable nativa y traduce selectedRowId y title\\ndescription', async () => {
    const { call, sent, sentLists, botProcessor } = setup((msg) => {
      if (msg.body === 'btn_availability') {
        return {
          nextStep: 'STEP_1_DATES',
          textMessage: 'Paso 1 fechas',
          interactive: {
            interactiveType: 'list-picker',
            listSections: [
              {
                title: 'Fechas',
                rows: [
                  { id: 'date_weekend', title: '🏖️ Este fin de semana', description: 'Próximos días' },
                  { id: 'date_next_week', title: '🗓️ Próxima semana', description: '3 a 5 noches' },
                ],
              },
            ],
          },
        };
      }
      return {
        nextStep: 'MAIN_MENU',
        textMessage: 'Menú texto fallback',
        interactive: {
          interactiveType: 'quick-reply',
          buttons: [
            { id: 'btn_availability', title: '🏖️ Consultar Disponibilidad' },
            { id: 'btn_booking', title: '📅 Estado de Mi Reserva' },
            { id: 'btn_agent', title: '👤 Hablar con un Asesor' },
          ],
        },
      };
    });

    await call(incoming(GUEST, 'hola'));
    expect(sent).toHaveLength(0);
    expect(sentLists).toHaveLength(1);
    expect(sentLists[0].button).toBe('Elegir fechas');
    expect(sentLists[0].rows.map((r) => r.rowId)).toEqual([
      'btn_availability',
      'btn_booking',
      'btn_agent',
    ]);

    // Respuesta sin selectedRowId (solo body "title\ndescription") → mapeado por primera línea
    await call(incoming(GUEST, '🏖️ Consultar Disponibilidad\nBuscar por fechas, personas y presupuesto'));
    expect(botProcessor).toHaveBeenLastCalledWith(
      expect.objectContaining({ phoneNumber: GUEST, body: 'btn_availability' })
    );
    expect(sentLists).toHaveLength(2);
    expect(sentLists[1].button).toBe('Elegir fechas');

    // Respuesta con selectedRowId explícito en _data.message.listResponseMessage
    await call(
      incoming(GUEST, '🏖️ Este fin de semana\nPróximos días', {
        _data: {
          notifyName: 'Huésped',
          message: {
            listResponseMessage: { singleSelectReply: { selectedRowId: 'date_weekend' } },
          },
        },
      })
    );
    expect(botProcessor).toHaveBeenLastCalledWith(
      expect.objectContaining({ phoneNumber: GUEST, body: 'date_weekend' })
    );
  });

  it('CA-2 (sendList): si sendListMessage falla, activa fallback automático a texto', async () => {
    const { call, sent, sendListSpy } = setup(() => ({
      nextStep: 'MAIN_MENU',
      textMessage: 'Fallback texto Menú Principal',
      interactive: {
        interactiveType: 'quick-reply',
        buttons: [
          { id: 'btn_availability', title: '🏖️ Consultar Disponibilidad' },
          { id: 'btn_agent', title: '👤 Hablar con un Asesor' },
        ],
      },
    }));

    sendListSpy.mockRejectedValueOnce(new Error('WAHA sendList HTTP 500'));
    await call(incoming(GUEST, 'hola'));

    expect(sent).toEqual([{ to: GUEST, text: 'Fallback texto Menú Principal' }]);
  });

  it('CA-4 (sendImage + sendList): ficha con mediaUrl envía foto con caption + lista de cierre con btn_next_option', async () => {
    const { call, sent, sentImages, sentLists } = setup(() => ({
      nextStep: 'STEP_4_RESULT_AND_URL',
      textMessage: '🏡 Ficha\n👉 https://venestay.com/listing/abc',
      mediaUrl: 'https://cdn.test/cover.jpg',
      interactive: {
        interactiveType: 'quick-reply',
        buttons: [
          { id: 'btn_next_option', title: '🔄 Ver otra opción' },
          { id: 'btn_availability', title: '🏖️ Nueva Consulta' },
          { id: 'btn_menu', title: '🏠 Menú Principal' },
        ],
      },
    }));

    await call(incoming(GUEST, '1'));
    expect(sent).toHaveLength(0);
    expect(sentImages).toEqual([
      { to: GUEST, url: 'https://cdn.test/cover.jpg', caption: '🏡 Ficha\n👉 https://venestay.com/listing/abc' },
    ]);
    expect(sentLists).toHaveLength(1);
    expect(sentLists[0].title).toBe('🔒 ¿Aseguramos estas fechas?');
    expect(sentLists[0].description).toContain('20% de anticipo en Custodia Segura');
    expect(sentLists[0].button).toBe('Reservar / Opciones');
    expect(sentLists[0].button.length).toBeLessThanOrEqual(20);
    expect(sentLists[0].rows.map((r) => r.rowId)).toEqual([
      'btn_next_option',
      'btn_availability',
      'btn_menu',
    ]);
  });

  it('CA-2 (sendImage timeout/error): si sendImage falla, cae automáticamente a sendTextMessage + lista de cierre', async () => {
    const { call, sent, sentLists, sendImageSpy } = setup(() => ({
      nextStep: 'STEP_4_RESULT_AND_URL',
      textMessage: '🏡 Ficha fallback\n👉 https://venestay.com/listing/abc',
      mediaUrl: 'https://cdn.test/slow.jpg',
      interactive: {
        interactiveType: 'quick-reply',
        buttons: [
          { id: 'btn_availability', title: '🏖️ Nueva Consulta' },
          { id: 'btn_menu', title: '🏠 Menú Principal' },
        ],
      },
    }));

    sendImageSpy.mockRejectedValueOnce(new Error('The operation was aborted due to timeout'));
    await call(incoming(GUEST, '1'));

    expect(sent).toEqual([{ to: GUEST, text: '🏡 Ficha fallback\n👉 https://venestay.com/listing/abc' }]);
    expect(sentLists).toHaveLength(1);
  });
});

describe('WhatsAppPaymentIntake — OCR desactivado', () => {
  it('CA-5: no invoca Gemini y marca OCR_SKIPPED por defecto', async () => {
    delete process.env.WHATSAPP_ENABLE_OCR;
    const auditPaymentReceipt = vi.fn();
    const ocr = { auditPaymentReceipt } as unknown as PaymentVisionOCR;
    const intake = new WhatsAppPaymentIntake(ocr);

    // Aislar dependencias de Firestore/Storage del flujo
    const internals = intake as unknown as Record<string, unknown>;
    internals.findPendingBookingForPhone = vi.fn(async () => 'booking_1');
    internals.reserveOcrAttempt = vi.fn(async () => ({ allowed: true, alreadyNotified: false }));
    internals.uploadProofToStorage = vi.fn(async () => 'https://storage.test/proof.jpg');
    const commit = vi.fn(async () => ({ paymentId: 'payment_1', bookingCode: 'VEN-777888' }));
    internals.commitPaymentAndBooking = commit;

    const adapter = {
      name: 'waha' as const,
      verifySignature: () => true,
      parseIncomingWebhook: () => null,
      downloadMedia: vi.fn(async () => ({
        base64: 'AAA',
        mimeType: 'image/jpeg',
        buffer: Buffer.from('AAA'),
      })),
      sendTextMessage: vi.fn(async () => true),
    };

    const result = await intake.handleIncomingMessage(
      {
        id: 'img_1',
        provider: 'waha',
        fromPhone: GUEST,
        timestamp: 0,
        body: '',
        hasMedia: true,
        mediaType: 'image',
        mediaRef: '/api/files/pago.jpg',
        mimeType: 'image/jpeg',
        rawPayload: {},
      },
      adapter
    );

    expect(auditPaymentReceipt).not.toHaveBeenCalled();
    expect(result.action).toBe('SUBMITTED_FOR_VERIFICATION');
    expect(result.ocrFlags).toEqual(['OCR_SKIPPED']);
    expect(commit).toHaveBeenCalledWith(expect.objectContaining({ ocrResult: null, ocrFlags: ['OCR_SKIPPED'] }));
    expect(adapter.sendTextMessage).toHaveBeenCalledWith(GUEST, expect.stringContaining('REF: VEN-777888'));
  });

  it('acepta comprobantes en PDF (application/pdf) marcando OCR_SKIPPED y enviando confirmación con REF', async () => {
    const auditPaymentReceipt = vi.fn();
    const ocr = { auditPaymentReceipt } as unknown as PaymentVisionOCR;
    const intake = new WhatsAppPaymentIntake(ocr, { enableOcr: true });

    const internals = intake as unknown as Record<string, unknown>;
    internals.findPendingBookingForPhone = vi.fn(async () => 'booking_pdf_1');
    internals.reserveOcrAttempt = vi.fn(async () => ({ allowed: true, alreadyNotified: false }));
    internals.uploadProofToStorage = vi.fn(async () => 'https://storage.test/proof.pdf');
    const commit = vi.fn(async () => ({ paymentId: 'payment_pdf_1', bookingCode: 'VEN-PDF01' }));
    internals.commitPaymentAndBooking = commit;

    const adapter = {
      name: 'waha' as const,
      verifySignature: () => true,
      parseIncomingWebhook: () => null,
      downloadMedia: vi.fn(async () => ({
        base64: 'JVBERi0xLjQ=',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4'),
      })),
      sendTextMessage: vi.fn(async () => true),
    };

    const result = await intake.handleIncomingMessage(
      {
        id: 'pdf_1',
        provider: 'waha',
        fromPhone: GUEST,
        timestamp: 0,
        body: '',
        hasMedia: true,
        mediaType: 'document',
        mediaRef: '/api/files/comprobante.pdf',
        mimeType: 'application/pdf',
        rawPayload: {},
      },
      adapter
    );

    expect(auditPaymentReceipt).not.toHaveBeenCalled();
    expect(result.processed).toBe(true);
    expect(result.action).toBe('SUBMITTED_FOR_VERIFICATION');
    expect(result.ocrFlags).toEqual(['OCR_SKIPPED']);
    expect(adapter.sendTextMessage).toHaveBeenCalledWith(GUEST, expect.stringContaining('REF: VEN-PDF01'));
  });

  it('SPEC-UX: reactiva el bot pausado con "volver" y avisa si envía imagen sin reserva activa', async () => {
    const { gate, sent, call } = setup();

    // 1. Pausar bot y probar reactivación con "volver"
    await gate.pause(GUEST, 'HUMAN_REQUESTED');
    const stillPaused = await call(incoming(GUEST, 'gracias'));
    expect(stillPaused.result?.action).toBe('IGNORED_BOT_PAUSED');

    const resumed = await call(incoming(GUEST, 'volver'));
    expect(resumed.result?.action).toBe('BOT_REPLIED');

    // 2. Enviar imagen sin reserva PENDING_PAYMENT -> debe avisar en lugar de guardar silencio
    const noBookingOutcome = await call(
      incoming(GUEST, '', {
        hasMedia: true,
        media: { url: '/api/files/cap.jpg', mimetype: 'image/jpeg' },
      })
    );
    expect(noBookingOutcome.result?.action).toBe('IGNORED_NO_BOOKING');
    expect(sent.some((m) => m.text.includes('No encontramos una reserva pendiente'))).toBe(true);
  });
});
