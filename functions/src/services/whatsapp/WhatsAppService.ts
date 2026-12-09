import { FieldValue } from 'firebase-admin/firestore';
import * as functions from 'firebase-functions';
import { db } from '../../config/db';
import {
  ImageMessagePayload,
  IntakeResult,
  ListMessagePayload,
  ListMessageRow,
  NormalizedMessage,
  OutgoingEcho,
  PollMessagePayload,
  SupportedProvider,
  WebhookRequest,
  WhatsAppProviderAdapter,
} from './types';
import { WahaProvider } from './providers/WahaProvider';
import { MetaCloudProvider } from './providers/MetaCloudProvider';
import { PaymentVisionOCR } from '../ai/PaymentVisionOCR';
import { WhatsAppPaymentIntake } from '../payments/WhatsAppPaymentIntake';
import { BotConversationGate } from './BotConversationGate';
import { getWhatsAppBotFeatures, type WhatsAppBotFeatures } from './botFeatures';
import { processWhatsAppMessage, updateSessionStep } from '../../whatsapp/handler';
import type { BotStepResponse, SanitizedIncomingMessage } from '../../whatsapp/types';

export type BotProcessor = (msg: SanitizedIncomingMessage) => Promise<BotStepResponse>;

export type OnPaymentSubmittedHook = (
  phoneE164: string,
  bookingId: string
) => Promise<void>;

export interface WhatsAppServiceDependencies {
  wahaAdapter?: WahaProvider;
  metaAdapter?: MetaCloudProvider;
  intake?: WhatsAppPaymentIntake;
  botProcessor?: BotProcessor;
  gate?: BotConversationGate;
  features?: Partial<WhatsAppBotFeatures>;
  onPaymentSubmitted?: OnPaymentSubmittedHook;
}

export const UNSUPPORTED_MEDIA_TEXT =
  'Por ahora solo puedo leer mensajes de texto 🙏 Escribe *MENU* para ver las opciones.';

export const HUMAN_HANDOFF_TEXT =
  '🛎️ Un asesor de VeneStay te responderá en este mismo chat en breve. Escribe *MENU* para volver al asistente.';

export const NO_PENDING_BOOKING_PROOF_TEXT =
  '⚠️ No encontramos una reserva pendiente de pago activa para este número (puede que haya expirado o aún no la hayas generado). Escribe *ASESOR* para ayudarte o *MENU* para iniciar una reserva.';

const LISTING_CARD_CLOSING_OPTIONS =
  `────────────────────\n` +
  `¿Cómo deseas continuar?\n\n` +
  `1️⃣ 🚀 *Reservar Ahora (Anticipo 20%)*\n` +
  `2️⃣ 🏖️ *Nueva Consulta en Lechería*\n` +
  `3️⃣ 👤 *Hablar con un Asesor*\n` +
  `0️⃣ 🏠 *Menú Principal*\n\n` +
  `_Responde 1, 2, 3 o 0_`;

type WebhookOutcome = {
  statusCode: number;
  body: Record<string, unknown>;
  result?: IntakeResult;
};

function normalizeCommand(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const RESUME_COMMANDS = new Set([
  'menu',
  '0',
  'inicio',
  'volver',
  'volver al menu',
  'menu principal',
]);

function isResumeCommand(command: string): boolean {
  return RESUME_COMMANDS.has(command);
}

interface BuiltInteractivePoll {
  poll: PollMessagePayload;
  optionMap: Record<string, string>;
}

interface BuiltInteractiveList {
  list: ListMessagePayload;
  optionMap: Record<string, string>;
}

const DEFAULT_ROW_DESCRIPTIONS: Record<string, string> = {
  btn_reserve_now: 'Bloquear fechas con anticipo del 20%',
  btn_next_option: 'Ver otro alojamiento libre para estas fechas',
  btn_availability: 'Buscar por fechas, personas y presupuesto',
  btn_booking: 'Consultar el estado con tu código REF',
  btn_agent: 'Atención personalizada en este chat',
  btn_advisor: 'Atención personalizada en este chat',
  btn_menu: 'Volver al menú principal',
  cap_1_2: 'Pareja o viaje individual',
  cap_3_4: 'Familia pequeña',
  cap_5_8: 'Grupo o familia grande',
  price_all: 'Mostrar todas las disponibles (desde menor precio)',
  pay_pago_movil: 'Transferencia en Bolívares (tasa USDT)',
  pay_binance: 'Envío sin comisión por Email o ID',
  pay_zelle: 'Transferencia en dólares (EE.UU.)',
};

function buildListMeta(
  botResponse: BotStepResponse,
  senderName: string
): { title: string; description: string; button: string; sectionTitle: string } {
  switch (botResponse.nextStep) {
    case 'MAIN_MENU':
      return {
        title: 'VeneStay Lechería',
        description: `👋 ¡Hola${senderName ? ` ${senderName}` : ''}! Bienvenido a *VeneStay*.\n📍 Propiedades verificadas en Lechería, Anzoátegui.\n\n📅 ¿Para qué fechas buscas alojamiento?\n_(También puedes escribirlas directo, ej: 15 al 18 dic)_`,
        button: 'Elegir fechas',
        sectionTitle: '¿Para qué fechas buscas?',
      };
    case 'STEP_1_DATES':
      return {
        title: 'Paso 1 de 3 · Fechas',
        description: '📅 ¿Para qué fechas buscas alojamiento en Lechería?\n_(También puedes escribirlas directo, ej: 15 al 18 dic)_',
        button: 'Elegir fechas',
        sectionTitle: 'Período de estadía',
      };
    case 'STEP_1_CHECKIN_MONTH':
      return {
        title: 'Paso 1 · Mes de llegada',
        description: '📅 Selecciona el *mes* en el que deseas llegar (o escribe tus fechas, ej: 15 al 18 dic):',
        button: 'Elegir mes',
        sectionTitle: 'Próximos meses',
      };
    case 'STEP_1_CHECKIN_WEEK':
      return {
        title: 'Paso 1 · Semana de llegada',
        description: '📆 Selecciona la *semana* de llegada:',
        button: 'Elegir semana',
        sectionTitle: 'Semanas disponibles',
      };
    case 'STEP_1_CHECKIN_DAY':
      return {
        title: 'Paso 1 · Día de llegada',
        description: '📅 Selecciona el *día exacto de llegada* (Check-in):',
        button: 'Elegir llegada',
        sectionTitle: 'Día de llegada',
      };
    case 'STEP_1_NIGHTS':
      return {
        title: 'Paso 1 · Cantidad de noches',
        description: '🌙 ¿Cuántas noches te gustaría hospedarte?',
        button: 'Elegir noches',
        sectionTitle: 'Duración de la estadía',
      };
    case 'STEP_2_CAPACITY':
      return {
        title: 'Paso 2 de 3 · Huéspedes',
        description: '👥 ¿Para cuántas personas buscas alojamiento en Lechería?',
        button: 'Elegir personas',
        sectionTitle: 'Capacidad del apartamento',
      };
    case 'STEP_3_PRICE':
      return {
        title: 'Paso 3 de 3 · Presupuesto',
        description: '💵 Elige tu rango de presupuesto por noche (USD):',
        button: 'Elegir presupuesto',
        sectionTitle: 'Tarifa por noche (USD)',
      };
    case 'STEP_4_RESULT_AND_URL':
      return {
        title: '🔒 ¿Aseguramos estas fechas?',
        description:
          'Bloquea esta propiedad hoy con solo el 20% de anticipo en Custodia Segura. El 80% restante lo pagas al llegar.',
        button: 'Reservar / Opciones',
        sectionTitle: '¿Cómo deseas continuar?',
      };
    case 'STEP_PAYMENT_GATEWAY':
      return {
        title: '💳 Elige tu Método de Pago',
        description: botResponse.textMessage.slice(0, 1000),
        button: 'Elegir método',
        sectionTitle: 'Métodos de pago disponibles',
      };
    default:
      return {
        title: 'VeneStay Lechería',
        description: 'Selecciona una opción:',
        button: 'Ver opciones',
        sectionTitle: 'Opciones',
      };
  }
}

function buildListFromInteractive(
  botResponse: BotStepResponse,
  senderName: string
): BuiltInteractiveList | null {
  const interactive = botResponse.interactive;
  if (!interactive) return null;

  const meta = buildListMeta(botResponse, senderName);
  const optionMap: Record<string, string> = {};
  const rows: ListMessageRow[] = [];

  if (interactive.listSections && interactive.listSections.length > 0) {
    for (const section of interactive.listSections) {
      for (const row of section.rows) {
        const title = row.title.trim();
        if (title && !optionMap[title]) {
          optionMap[title] = row.id;
          rows.push({
            rowId: row.id,
            title,
            description: row.description ?? DEFAULT_ROW_DESCRIPTIONS[row.id] ?? null,
          });
        }
      }
    }
  } else if (interactive.buttons && interactive.buttons.length > 0) {
    for (const btn of interactive.buttons) {
      const title = btn.title.trim();
      if (title && !optionMap[title]) {
        optionMap[title] = btn.id;
        rows.push({
          rowId: btn.id,
          title,
          description: DEFAULT_ROW_DESCRIPTIONS[btn.id] ?? null,
        });
      }
    }
  }

  if (rows.length < 2) return null;

  return {
    list: {
      title: meta.title,
      description: meta.description,
      footer: 'Toca una opción sin escribir',
      button: meta.button,
      sections: [{ title: meta.sectionTitle, rows }],
    },
    optionMap,
  };
}

function buildPollQuestion(botResponse: BotStepResponse, senderName: string): string {
  switch (botResponse.nextStep) {
    case 'MAIN_MENU':
      return `👋 ¡Hola${senderName ? ` ${senderName}` : ''}! Bienvenido a VeneStay (Lechería). ¿En qué te ayudamos hoy?`;
    case 'STEP_1_DATES':
      return '📅 Paso 1 de 3 · ¿Para qué fechas buscas alojamiento en Lechería?';
    case 'STEP_2_CAPACITY':
      return '👥 Paso 2 de 3 · ¿Para cuántas personas buscas alojamiento?';
    case 'STEP_3_PRICE':
      return '💵 Paso 3 de 3 · ¿Cuál es tu presupuesto por noche (USD)?';
    case 'STEP_4_RESULT_AND_URL':
      return '🔒 ¿Aseguramos estas fechas con el 20% de anticipo?';
    default:
      return 'Selecciona una opción:';
  }
}

function buildPollFromInteractive(
  botResponse: BotStepResponse,
  senderName: string
): BuiltInteractivePoll | null {
  const interactive = botResponse.interactive;
  if (!interactive) return null;

  const entries: Array<{ id: string; title: string }> = [];
  if (interactive.buttons && interactive.buttons.length > 0) {
    for (const btn of interactive.buttons) {
      if (btn.title.trim()) {
        entries.push({ id: btn.id, title: btn.title.trim() });
      }
    }
  } else if (interactive.listSections && interactive.listSections.length > 0) {
    for (const section of interactive.listSections) {
      for (const row of section.rows) {
        if (row.title.trim()) {
          entries.push({ id: row.id, title: row.title.trim() });
        }
      }
    }
  }

  if (entries.length < 2) return null;

  const optionMap: Record<string, string> = {};
  const options: string[] = [];
  for (const entry of entries) {
    if (!optionMap[entry.title]) {
      optionMap[entry.title] = entry.id;
      options.push(entry.title);
    }
  }

  if (options.length < 2) return null;

  return {
    poll: {
      name: buildPollQuestion(botResponse, senderName),
      options,
      multipleAnswers: false,
    },
    optionMap,
  };
}

export class WhatsAppService {
  private readonly adapters: Record<SupportedProvider, WhatsAppProviderAdapter>;
  private readonly intake: WhatsAppPaymentIntake;
  private readonly botProcessor: BotProcessor;
  private readonly gate: BotConversationGate;
  private readonly features: WhatsAppBotFeatures;
  private readonly onPaymentSubmittedFn: OnPaymentSubmittedHook;

  constructor(deps: WhatsAppServiceDependencies = {}) {
    const allowInsecureDev =
      process.env.FUNCTIONS_EMULATOR === 'true' || process.env.NODE_ENV === 'test';

    this.adapters = {
      waha:
        deps.wahaAdapter ??
        new WahaProvider({
          baseUrl: process.env.WAHA_BASE_URL || '',
          apiKey: process.env.WAHA_API_KEY || '',
          webhookHmacKey: process.env.WAHA_WEBHOOK_HMAC_KEY,
          session: process.env.WAHA_SESSION || 'default',
          allowInsecureDev,
        }),
      meta:
        deps.metaAdapter ??
        new MetaCloudProvider({
          accessToken: process.env.META_ACCESS_TOKEN || '',
          phoneNumberId: process.env.META_PHONE_NUMBER_ID || '',
          verifyToken: process.env.META_VERIFY_TOKEN || '',
          appSecret: process.env.META_APP_SECRET,
          allowInsecureDev,
        }),
    };

    const ocr = new PaymentVisionOCR(process.env.GEMINI_API_KEY || '');
    this.intake = deps.intake ?? new WhatsAppPaymentIntake(ocr);
    this.botProcessor = deps.botProcessor ?? processWhatsAppMessage;
    this.gate = deps.gate ?? BotConversationGate.fromEnv();
    this.features = getWhatsAppBotFeatures(deps.features);
    this.onPaymentSubmittedFn =
      deps.onPaymentSubmitted ??
      (async (phoneE164: string, bookingId: string) => {
        await updateSessionStep(phoneE164, 'STEP_BOOKING_COMPLETED', {
          pendingBookingId: bookingId,
        });
      });
  }

  public getActiveProviderName(): SupportedProvider {
    const configured = (process.env.WHATSAPP_PROVIDER || 'waha').trim().toLowerCase();
    return configured === 'meta' ? 'meta' : 'waha';
  }

  public getAdapter(provider?: SupportedProvider): WhatsAppProviderAdapter {
    const target = provider ?? this.getActiveProviderName();
    return this.adapters[target];
  }

  public getFeatures(): WhatsAppBotFeatures {
    return { ...this.features };
  }

  public async handleWebhook(
    provider: SupportedProvider,
    req: WebhookRequest
  ): Promise<WebhookOutcome> {
    const rawAdapter = this.getAdapter(provider);

    // 1. Firma
    if (!rawAdapter.verifySignature(req)) {
      functions.logger.warn('WhatsAppService: firma de webhook inválida', { provider });
      return {
        statusCode: 403,
        body: { ok: false, error: 'Invalid webhook signature' },
      };
    }

    const isWaha = provider === 'waha';
    // Todo texto saliente queda registrado (hash) para reconocer su eco fromMe
    const adapter = isWaha ? this.gate.wrapAdapter(rawAdapter) : rawAdapter;

    // 2. Mensajes salientes (fromMe): eco del bot u operador humano
    if (isWaha && adapter.parseOutgoingEcho) {
      const echo = adapter.parseOutgoingEcho(req.body);
      if (echo) {
        return this.handleOutgoingEcho(echo, adapter);
      }
    }

    // 3. Mensaje entrante + deduplicación
    const message = adapter.parseIncomingWebhook(req.body);
    if (!message) {
      return {
        statusCode: 200,
        body: { ok: true, ignored: true, reason: 'No actionable incoming message' },
      };
    }

    const isFirstTime = await this.claimProcessedMessage(message);
    if (!isFirstTime) {
      functions.logger.info('WhatsAppService: mensaje duplicado descartado', {
        provider,
        messageId: message.id,
      });
      return {
        statusCode: 200,
        body: { ok: true, duplicate: true, messageId: message.id },
      };
    }

    // 4. Resolución de teléfono @lid
    if (!message.fromPhone && message.rawFromJid && adapter.resolveSenderPhone) {
      const resolved = await adapter.resolveSenderPhone(message.rawFromJid);
      if (resolved) {
        message.fromPhone = resolved;
      }
    }
    if (!message.fromPhone) {
      functions.logger.warn('WhatsAppService: remitente sin teléfono resoluble', {
        provider,
        messageId: message.id,
        rawFromJid: message.rawFromJid,
      });
      return this.outcome({ processed: false, action: 'IGNORED_UNRESOLVED_SENDER' });
    }

    // 5. Imágenes o PDF: comprobantes de pago (requiere reserva PENDING_PAYMENT)
    const isImage = message.hasMedia && message.mediaType === 'image' && Boolean(message.mediaRef);
    const isPdf =
      message.hasMedia &&
      message.mediaType === 'document' &&
      (message.mimeType || '').toLowerCase().includes('pdf') &&
      Boolean(message.mediaRef);
    const isPaymentProof = isImage || isPdf;

    if (isPaymentProof || !isWaha) {
      if (isPaymentProof && !this.features.paymentOcrIntake) {
        return {
          statusCode: 200,
          body: { ok: true, processed: false, action: 'PAYMENT_OCR_DISABLED' },
        };
      }

      const result = await this.intake.handleIncomingMessage(message, adapter);

      if (
        isWaha &&
        isPaymentProof &&
        !result.processed &&
        result.action === 'IGNORED_NO_BOOKING' &&
        this.gate.isAllowed(message.fromPhone)
      ) {
        await this.safeSend(adapter, message.fromPhone, NO_PENDING_BOOKING_PROOF_TEXT);
      }

      if (result.processed && result.action === 'SUBMITTED_FOR_VERIFICATION' && result.bookingId) {
        try {
          await this.onPaymentSubmittedFn(message.fromPhone, result.bookingId);
        } catch (syncErr) {
          functions.logger.warn(
            'WhatsAppService: no se pudo sincronizar sesión tras pago (no bloqueante)',
            {
              fromPhone: message.fromPhone,
              bookingId: result.bookingId,
              error: syncErr instanceof Error ? syncErr.message : String(syncErr),
            }
          );
        }
      }

      return this.outcome(result);
    }

    if (!this.features.conversationalBot) {
      return {
        statusCode: 200,
        body: { ok: true, processed: false, action: 'IGNORED_CONVERSATIONAL_DISABLED' },
      };
    }

    return this.handleAssistantMessage(message, adapter);
  }

  private async handleOutgoingEcho(
    echo: OutgoingEcho,
    adapter: WhatsAppProviderAdapter
  ): Promise<WebhookOutcome> {
    let chatPhone = echo.chatPhone;
    if (!chatPhone && echo.rawChatJid && adapter.resolveSenderPhone) {
      chatPhone = (await adapter.resolveSenderPhone(echo.rawChatJid)) ?? '';
    }
    if (!chatPhone) {
      return this.outcome({ processed: false, action: 'IGNORED_UNRESOLVED_SENDER' });
    }

    const isEcho =
      echo.source === 'api' || (await this.gate.isBotEcho(chatPhone, echo.body));
    if (isEcho) {
      return this.outcome({ processed: false, action: 'IGNORED_BOT_ECHO' });
    }

    // Solo aplica a chats donde el bot opera
    if (!this.gate.isAllowed(chatPhone)) {
      return this.outcome({ processed: false, action: 'IGNORED_NOT_ALLOWLISTED' });
    }

    await this.gate.pause(chatPhone, 'OPERATOR_TAKEOVER');
    return this.outcome({ processed: true, action: 'OPERATOR_TAKEOVER' });
  }

  private async handleAssistantMessage(
    message: NormalizedMessage,
    adapter: WhatsAppProviderAdapter
  ): Promise<WebhookOutcome> {
    const phone = message.fromPhone;

    // 6. Allowlist (fail-closed)
    if (!this.gate.isAllowed(phone)) {
      functions.logger.info('WhatsAppService: remitente fuera de allowlist, sin respuesta', {
        messageId: message.id,
      });
      return this.outcome({ processed: false, action: 'IGNORED_NOT_ALLOWLISTED' });
    }

    const command = normalizeCommand(message.body || '');

    // 8. Chat pausado (operador humano / asesor): comandos flexibles lo reactivan
    const pause = await this.gate.getPauseState(phone);
    if (pause.paused) {
      if (!isResumeCommand(command)) {
        return this.outcome({ processed: false, action: 'IGNORED_BOT_PAUSED' });
      }
      await this.gate.resume(phone);
    }

    // 7. Audio, video, documento u otros sin texto
    const isUnsupported = message.mediaType !== 'none' || !command;
    if (isUnsupported) {
      await this.safeSend(adapter, phone, UNSUPPORTED_MEDIA_TEXT);
      return this.outcome({ processed: true, action: 'UNSUPPORTED_MEDIA_REPLIED' });
    }

    // 9. Asistente VeneStay (máquina de estados compartida con Twilio)
    const effectiveBody = message.selectedRowId
      ? message.selectedRowId
      : await this.gate.resolvePollSelection(phone, message.body);

    const botResponse = await this.botProcessor({
      phoneNumber: phone,
      body: effectiveBody,
      senderName: message.senderName || '',
      messageSid: message.id,
      rawPayload: message.rawPayload,
    });

    // 10. Envío: Lista nativa sendList (prioridad 1) → Poll (prioridad 2) → Texto (fallback)
    if (botResponse.nextStep === 'HUMAN_AGENT') {
      await this.safeSend(adapter, phone, HUMAN_HANDOFF_TEXT);
      await this.gate.pause(phone, 'HUMAN_REQUESTED');
      return this.outcome({
        processed: true,
        action: 'BOT_REPLIED',
        nextStep: botResponse.nextStep,
      });
    }

    const builtList = adapter.sendListMessage
      ? buildListFromInteractive(botResponse, message.senderName || '')
      : null;

    if (builtList && adapter.sendListMessage) {
      await this.gate.savePollOptionMap(phone, builtList.optionMap);

      if (botResponse.mediaUrl) {
        // Ficha de propiedad: foto real + ficha (con fallback automático a texto si timeout >6s o error)
        await this.sendPropertyCard(adapter, phone, botResponse.mediaUrl, botResponse.textMessage);
        const listOk = await this.safeSendList(adapter, phone, builtList.list);
        if (!listOk) {
          await this.safeSend(adapter, phone, LISTING_CARD_CLOSING_OPTIONS);
        }
      } else {
        const listOk = await this.safeSendList(adapter, phone, builtList.list);
        if (!listOk) {
          await this.safeSend(adapter, phone, botResponse.textMessage);
        }
      }

      return this.outcome({
        processed: true,
        action: 'BOT_REPLIED',
        nextStep: botResponse.nextStep,
      });
    }

    const builtPoll = adapter.sendPollMessage
      ? buildPollFromInteractive(botResponse, message.senderName || '')
      : null;

    if (builtPoll && adapter.sendPollMessage) {
      await this.gate.savePollOptionMap(phone, builtPoll.optionMap);

      if (botResponse.mediaUrl) {
        await this.safeSend(adapter, phone, botResponse.textMessage);
        const pollOk = await this.safeSendPoll(adapter, phone, builtPoll.poll);
        if (!pollOk) {
          await this.safeSend(adapter, phone, LISTING_CARD_CLOSING_OPTIONS);
        }
      } else {
        const pollOk = await this.safeSendPoll(adapter, phone, builtPoll.poll);
        if (!pollOk) {
          await this.safeSend(adapter, phone, botResponse.textMessage);
        }
      }
    } else {
      const text = botResponse.mediaUrl
        ? `${botResponse.textMessage}\n\n${LISTING_CARD_CLOSING_OPTIONS}`
        : botResponse.textMessage;
      await this.safeSend(adapter, phone, text);
    }

    return this.outcome({
      processed: true,
      action: 'BOT_REPLIED',
      nextStep: botResponse.nextStep,
    });
  }

  private outcome(result: IntakeResult): WebhookOutcome {
    return { statusCode: 200, body: { ok: true, ...result }, result };
  }

  private async safeSendList(
    adapter: WhatsAppProviderAdapter,
    toPhone: string,
    list: ListMessagePayload
  ): Promise<boolean> {
    if (!adapter.sendListMessage) return false;
    try {
      return await adapter.sendListMessage(toPhone, list);
    } catch (err) {
      functions.logger.warn(
        'WhatsAppService: fallo al enviar sendList, activando fallback de texto',
        {
          toPhone,
          provider: adapter.name,
          error: err instanceof Error ? err.message : String(err),
        }
      );
      return false;
    }
  }

  private async safeSendImage(
    adapter: WhatsAppProviderAdapter,
    toPhone: string,
    image: ImageMessagePayload
  ): Promise<boolean> {
    if (!adapter.sendImageMessage) return false;
    try {
      return await adapter.sendImageMessage(toPhone, image);
    } catch (err) {
      functions.logger.warn(
        'WhatsAppService: fallo o timeout en sendImage, activando fallback de texto',
        {
          toPhone,
          provider: adapter.name,
          error: err instanceof Error ? err.message : String(err),
        }
      );
      return false;
    }
  }

  /**
   * Envía la ficha de propiedad con foto real:
   * - Si la ficha cabe en el límite seguro de WhatsApp (<= 1000 chars), va como caption.
   * - Si supera 1000 chars, envía foto con título corto + texto completo aparte.
   * - Si sendImage falla o vence el timeout de 6s, cae automáticamente a sendTextMessage.
   */
  private async sendPropertyCard(
    adapter: WhatsAppProviderAdapter,
    toPhone: string,
    mediaUrl: string,
    textMessage: string
  ): Promise<void> {
    if (!adapter.sendImageMessage) {
      await this.safeSend(adapter, toPhone, textMessage);
      return;
    }

    if (textMessage.length <= 1000) {
      const imgOk = await this.safeSendImage(adapter, toPhone, {
        url: mediaUrl,
        caption: textMessage,
      });
      if (!imgOk) {
        await this.safeSend(adapter, toPhone, textMessage);
      }
      return;
    }

    const shortCaption = textMessage.split('\n').slice(0, 4).join('\n').slice(0, 300);
    await this.safeSendImage(adapter, toPhone, {
      url: mediaUrl,
      caption: shortCaption,
    });
    await this.safeSend(adapter, toPhone, textMessage);
  }

  private async safeSendPoll(
    adapter: WhatsAppProviderAdapter,
    toPhone: string,
    poll: PollMessagePayload
  ): Promise<boolean> {
    if (!adapter.sendPollMessage) return false;
    try {
      return await adapter.sendPollMessage(toPhone, poll);
    } catch (err) {
      functions.logger.warn(
        'WhatsAppService: fallo al enviar poll, activando fallback de texto',
        {
          toPhone,
          provider: adapter.name,
          error: err instanceof Error ? err.message : String(err),
        }
      );
      return false;
    }
  }

  private async safeSend(
    adapter: WhatsAppProviderAdapter,
    toPhone: string,
    text: string
  ): Promise<void> {
    try {
      await adapter.sendTextMessage(toPhone, text);
    } catch (err) {
      functions.logger.error('WhatsAppService: error enviando respuesta del asistente', {
        toPhone,
        provider: adapter.name,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  private async claimProcessedMessage(message: NormalizedMessage): Promise<boolean> {
    const docId = `${message.provider}_${message.id.replace(/[/\\]/g, '_')}`;
    try {
      await db.collection('whatsappProcessedMessages').doc(docId).create({
        provider: message.provider,
        messageId: message.id,
        fromPhone: message.fromPhone,
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    } catch (err: unknown) {
      const code = (err as { code?: number | string }).code;
      if (code === 6 || code === 'already-exists') {
        return false;
      }
      throw err;
    }
  }
}
