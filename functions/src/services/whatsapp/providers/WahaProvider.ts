import crypto from 'node:crypto';
import { z } from 'zod';
import {
  MediaDownloadResult,
  MediaType,
  NormalizedMessage,
  WebhookRequest,
  WhatsAppProviderAdapter,
} from '../types';
import { normalizePhoneToE164, toWahaChatId } from '../normalize';

const wahaMediaSchema = z.object({
  url: z.string().optional(),
  mimetype: z.string().optional(),
  filename: z.string().nullable().optional(),
});

const wahaPayloadSchema = z.object({
  id: z.string().min(1),
  timestamp: z.number().optional(),
  from: z.string().min(1),
  to: z.string().optional(),
  fromMe: z.boolean().optional().default(false),
  body: z.string().optional().default(''),
  hasMedia: z.boolean().optional().default(false),
  media: wahaMediaSchema.nullable().optional(),
  _data: z
    .object({
      notifyName: z.string().optional(),
    })
    .passthrough()
    .optional(),
});

const wahaWebhookSchema = z.object({
  event: z.string().min(1),
  session: z.string().optional().default('default'),
  payload: wahaPayloadSchema.optional(),
});

export interface WahaProviderConfig {
  baseUrl: string;
  apiKey: string;
  webhookHmacKey?: string;
  session?: string;
  allowInsecureDev?: boolean;
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) {
      return Array.isArray(value) ? value[0] : value;
    }
  }
  return undefined;
}

function resolveMediaType(mimeType?: string): MediaType {
  if (!mimeType) return 'none';
  const lower = mimeType.toLowerCase();
  if (lower.startsWith('image/')) return 'image';
  if (lower.startsWith('audio/')) return 'audio';
  if (lower.startsWith('video/')) return 'video';
  if (lower.includes('pdf') || lower.startsWith('application/')) return 'document';
  return 'none';
}

export class WahaProvider implements WhatsAppProviderAdapter {
  public readonly name = 'waha' as const;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly webhookHmacKey: string;
  private readonly session: string;
  private readonly allowInsecureDev: boolean;

  constructor(config: WahaProviderConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.apiKey = config.apiKey;
    this.webhookHmacKey = (config.webhookHmacKey || '').trim();
    this.session = config.session || 'default';
    this.allowInsecureDev = Boolean(config.allowInsecureDev);
  }

  public verifySignature(req: WebhookRequest): boolean {
    if (!this.webhookHmacKey) {
      return this.allowInsecureDev;
    }

    const signature = getHeader(req.headers, 'x-webhook-hmac');
    if (!signature) return false;

    const expected = crypto
      .createHmac('sha512', this.webhookHmacKey)
      .update(req.rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(signature.trim().toLowerCase(), 'utf8');
    const expBuf = Buffer.from(expected.toLowerCase(), 'utf8');

    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }

  public parseIncomingWebhook(body: unknown): NormalizedMessage | null {
    const parsed = wahaWebhookSchema.safeParse(body);
    if (!parsed.success) return null;

    const { event, payload } = parsed.data;
    if (event !== 'message' && event !== 'message.any') return null;
    if (!payload || payload.fromMe) return null;

    const fromPhone = normalizePhoneToE164(payload.from);
    if (!fromPhone) return null;

    const toPhone = normalizePhoneToE164(payload.to) ?? undefined;
    const mimeType = payload.media?.mimetype;
    const hasMedia = Boolean(payload.hasMedia && payload.media?.url);
    const mediaType: MediaType = hasMedia ? resolveMediaType(mimeType) : 'none';

    return {
      id: payload.id,
      provider: 'waha',
      fromPhone,
      toPhone,
      senderName: payload._data?.notifyName,
      timestamp: payload.timestamp ?? Math.floor(Date.now() / 1000),
      body: payload.body ?? '',
      hasMedia,
      mediaType,
      mediaRef: payload.media?.url,
      mimeType,
      rawPayload: body,
    };
  }

  public async downloadMedia(
    mediaRef: string,
    fallbackMimeType = 'image/jpeg'
  ): Promise<MediaDownloadResult> {
    if (!mediaRef) {
      throw new Error('WAHA downloadMedia: mediaRef vacío');
    }

    const resolvedUrl = mediaRef.startsWith('/')
      ? `${this.baseUrl}${mediaRef}`
      : mediaRef;

    const response = await fetch(resolvedUrl, {
      method: 'GET',
      headers: {
        'X-Api-Key': this.apiKey,
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(
        `WAHA downloadMedia error: HTTP ${response.status} ${response.statusText}`
      );
    }

    const arrayBuf = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const mimeType =
      response.headers.get('content-type')?.split(';')[0]?.trim() ||
      fallbackMimeType;

    return {
      buffer,
      base64: buffer.toString('base64'),
      mimeType,
    };
  }

  public async sendTextMessage(toPhoneE164: string, text: string): Promise<boolean> {
    if (!this.baseUrl || !this.apiKey) {
      throw new Error('WAHA sendTextMessage: configuración incompleta');
    }

    const url = `${this.baseUrl}/api/sendText`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({
        session: this.session,
        chatId: toWahaChatId(toPhoneE164),
        text,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`WAHA sendText error: HTTP ${response.status} ${errText}`);
    }

    return true;
  }
}
