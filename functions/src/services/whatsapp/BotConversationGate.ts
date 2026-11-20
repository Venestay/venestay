import crypto from 'node:crypto';
import * as functions from 'firebase-functions';
import { db } from '../../config/db';
import type { WhatsAppBotPauseReason } from '../../whatsapp/types';
import { normalizePhoneToE164 } from './normalize';
import type {
  ImageMessagePayload,
  ListMessagePayload,
  PollMessagePayload,
  WhatsAppProviderAdapter,
} from './types';

const SESSIONS_COLLECTION = 'whatsapp_sessions';
const MAX_RECENT_HASHES = 10;
const DEFAULT_PAUSE_HOURS = 12;

export interface BotPauseState {
  paused: boolean;
  until?: number;
  reason?: WhatsAppBotPauseReason;
}

/** Persistencia mínima requerida por el gate (inyectable para pruebas). */
export interface BotGateStore {
  read(phoneE164: string): Promise<Record<string, unknown> | null>;
  merge(phoneE164: string, data: Record<string, unknown>): Promise<void>;
}

export const firestoreBotGateStore: BotGateStore = {
  async read(phoneE164) {
    const snap = await db.collection(SESSIONS_COLLECTION).doc(phoneE164).get();
    return snap.exists ? (snap.data() as Record<string, unknown>) : null;
  },
  async merge(phoneE164, data) {
    await db.collection(SESSIONS_COLLECTION).doc(phoneE164).set(data, { merge: true });
  },
};

export interface BotConversationGateConfig {
  allowlist?: string[];
  pauseHours?: number;
  store?: BotGateStore;
  now?: () => number;
}

/** Normaliza el texto para comparar ecos (WAHA puede alterar saltos de línea/espacios finales). */
export function hashBotText(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/** Parsea una lista de teléfonos separada por comas, punto y coma o espacios a E.164. */
export function parseAllowlist(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map((entry) => normalizePhoneToE164(entry))
    .filter((phone): phone is string => Boolean(phone));
}

/**
 * Controla a quién responde el bot en el número vinculado (WAHA):
 * - Allowlist (fail-closed: lista vacía => no responde a nadie).
 * - Pausa por intervención de operador humano o solicitud de asesor.
 * - Registro de hashes de textos enviados para distinguir ecos del bot.
 */
export class BotConversationGate {
  private readonly allowlist: Set<string>;
  private readonly pauseMs: number;
  private readonly store: BotGateStore;
  private readonly now: () => number;

  constructor(config: BotConversationGateConfig = {}) {
    this.allowlist = new Set(config.allowlist ?? []);
    const hours =
      typeof config.pauseHours === 'number' && config.pauseHours > 0
        ? config.pauseHours
        : DEFAULT_PAUSE_HOURS;
    this.pauseMs = hours * 60 * 60 * 1000;
    this.store = config.store ?? firestoreBotGateStore;
    this.now = config.now ?? (() => Date.now());
  }

  public static fromEnv(): BotConversationGate {
    const hours = Number(process.env.WHATSAPP_BOT_PAUSE_HOURS);
    return new BotConversationGate({
      allowlist: parseAllowlist(process.env.WHATSAPP_BOT_ALLOWLIST),
      pauseHours: Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_PAUSE_HOURS,
    });
  }

  public isAllowed(phoneE164: string): boolean {
    return Boolean(phoneE164) && this.allowlist.has(phoneE164);
  }

  public async getPauseState(phoneE164: string): Promise<BotPauseState> {
    const data = await this.store.read(phoneE164);
    const until = typeof data?.botPausedUntil === 'number' ? data.botPausedUntil : 0;
    if (until > this.now()) {
      return {
        paused: true,
        until,
        reason: data?.pausedReason as WhatsAppBotPauseReason | undefined,
      };
    }
    return { paused: false };
  }

  public async pause(phoneE164: string, reason: WhatsAppBotPauseReason): Promise<number> {
    const until = this.now() + this.pauseMs;
    await this.store.merge(phoneE164, { botPausedUntil: until, pausedReason: reason });
    functions.logger.info('BotConversationGate: bot pausado en chat', { phoneE164, reason, until });
    return until;
  }

  public async resume(phoneE164: string): Promise<void> {
    await this.store.merge(phoneE164, { botPausedUntil: 0, pausedReason: null });
  }

  /** Registra el hash de un texto ANTES de enviarlo, para reconocer luego su eco fromMe. */
  public async recordBotReply(phoneE164: string, text: string): Promise<void> {
    const hash = hashBotText(text);
    const data = await this.store.read(phoneE164);
    const previous = Array.isArray(data?.recentBotReplyHashes)
      ? (data?.recentBotReplyHashes as unknown[]).filter(
          (h): h is string => typeof h === 'string'
        )
      : [];
    const recent = [...previous.filter((h) => h !== hash), hash].slice(-MAX_RECENT_HASHES);
    await this.store.merge(phoneE164, { lastBotReplyHash: hash, recentBotReplyHashes: recent });
  }

  public async isBotEcho(phoneE164: string, text: string): Promise<boolean> {
    const data = await this.store.read(phoneE164);
    if (!data) return false;
    const hash = hashBotText(text);
    if (data.lastBotReplyHash === hash) return true;
    return Array.isArray(data.recentBotReplyHashes) && data.recentBotReplyHashes.includes(hash);
  }

  /** Guarda el mapa opción-votada -> id determinista para traducir el próximo poll.vote. */
  public async savePollOptionMap(
    phoneE164: string,
    optionMap: Record<string, string>
  ): Promise<void> {
    await this.store.merge(phoneE164, { lastPollOptionMap: optionMap });
  }

  /** Traduce el texto exacto de una opción votada o fila de lista (title\ndescription) al id. */
  public async resolvePollSelection(
    phoneE164: string,
    selectedOption: string
  ): Promise<string> {
    const trimmed = selectedOption.trim();
    if (!trimmed) return '';
    const data = await this.store.read(phoneE164);
    const map = data?.lastPollOptionMap;
    if (map && typeof map === 'object') {
      const record = map as Record<string, unknown>;
      const direct = record[trimmed];
      if (typeof direct === 'string' && direct.trim()) {
        return direct.trim();
      }
      const firstLine = trimmed.split(/\r?\n/)[0]?.trim();
      if (firstLine) {
        const fromFirstLine = record[firstLine];
        if (typeof fromFirstLine === 'string' && fromFirstLine.trim()) {
          return fromFirstLine.trim();
        }
      }
    }
    return trimmed;
  }

  /**
   * Envuelve un adaptador para que todo texto/poll enviado (bot o intake de pagos)
   * quede registrado como respuesta del bot antes de salir.
   */
  public wrapAdapter(adapter: WhatsAppProviderAdapter): WhatsAppProviderAdapter {
    const sendTextMessage = async (toPhoneE164: string, text: string): Promise<boolean> => {
      try {
        await this.recordBotReply(toPhoneE164, text);
      } catch (err) {
        functions.logger.warn('BotConversationGate: no se pudo registrar hash de respuesta', {
          toPhoneE164,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return adapter.sendTextMessage(toPhoneE164, text);
    };

    const sendPollMessage = adapter.sendPollMessage
      ? async (toPhoneE164: string, poll: PollMessagePayload): Promise<boolean> => {
          try {
            await this.recordBotReply(toPhoneE164, poll.name);
          } catch (err) {
            functions.logger.warn('BotConversationGate: no se pudo registrar hash de poll', {
              toPhoneE164,
              error: err instanceof Error ? err.message : String(err),
            });
          }
          return adapter.sendPollMessage!(toPhoneE164, poll);
        }
      : undefined;

    const sendListMessage = adapter.sendListMessage
      ? async (toPhoneE164: string, list: ListMessagePayload): Promise<boolean> => {
          try {
            await this.recordBotReply(toPhoneE164, list.description);
            if (list.title && list.title !== list.description) {
              await this.recordBotReply(toPhoneE164, list.title);
            }
          } catch (err) {
            functions.logger.warn('BotConversationGate: no se pudo registrar hash de lista', {
              toPhoneE164,
              error: err instanceof Error ? err.message : String(err),
            });
          }
          return adapter.sendListMessage!(toPhoneE164, list);
        }
      : undefined;

    const sendImageMessage = adapter.sendImageMessage
      ? async (toPhoneE164: string, image: ImageMessagePayload): Promise<boolean> => {
          if (image.caption) {
            try {
              await this.recordBotReply(toPhoneE164, image.caption);
            } catch (err) {
              functions.logger.warn('BotConversationGate: no se pudo registrar hash de imagen', {
                toPhoneE164,
                error: err instanceof Error ? err.message : String(err),
              });
            }
          }
          return adapter.sendImageMessage!(toPhoneE164, image);
        }
      : undefined;

    return {
      name: adapter.name,
      verifySignature: (req) => adapter.verifySignature(req),
      parseIncomingWebhook: (body) => adapter.parseIncomingWebhook(body),
      parseOutgoingEcho: adapter.parseOutgoingEcho?.bind(adapter),
      resolveSenderPhone: adapter.resolveSenderPhone?.bind(adapter),
      downloadMedia: (ref, mime) => adapter.downloadMedia(ref, mime),
      sendTextMessage,
      sendPollMessage,
      sendListMessage,
      sendImageMessage,
    };
  }
}
