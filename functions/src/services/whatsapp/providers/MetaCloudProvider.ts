import crypto from 'node:crypto';
import { z } from 'zod';
import {
  ImageMessagePayload,
  MediaDownloadResult,
  MediaType,
  NormalizedMessage,
  WebhookRequest,
  WhatsAppProviderAdapter,
} from '../types';
import { normalizePhoneToE164, toMetaRecipient } from '../normalize';

const GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';

const metaMessageSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  timestamp: z.string().optional(),
  type: z.string().min(1),
  text: z.object({ body: z.string() }).optional(),
  image: z
    .object({
      id: z.string().min(1),
      mime_type: z.string().optional(),
      caption: z.string().optional(),
    })
    .optional(),
  document: z
    .object({
      id: z.string().min(1),
      mime_type: z.string().optional(),
      caption: z.string().optional(),
    })
    .optional(),
});

const metaWebhookSchema = z.object({
  object: z.string().optional(),
  entry: z
    .array(
      z.object({
        changes: z
          .array(
            z.object({
              field: z.string().optional(),
              value: z
                .object({
                  metadata: z
                    .object({
                      display_phone_number: z.string().optional(),
                      phone_number_id: z.string().optional(),
                    })
                    .optional(),
                  contacts: z
                    .array(
                      z.object({
                        profile: z.object({ name: z.string().optional() }).optional(),
                        wa_id: z.string().optional(),
                      })
                    )
                    .optional(),
                  messages: z.array(metaMessageSchema).optional(),
                })
                .passthrough(),
            })
          )
          .optional(),
      })
    )
    .optional(),
});

const metaMediaMetadataSchema = z.object({
  url: z.string().url(),
  mime_type: z.string().optional(),
});

export interface MetaCloudProviderConfig {
  accessToken: string;
  phoneNumberId: string;
  verifyToken: string;
  appSecret?: string;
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

export class MetaCloudProvider implements WhatsAppProviderAdapter {
  public readonly name = 'meta' as const;
  private readonly accessToken: string;
  private readonly phoneNumberId: string;
  private readonly verifyToken: string;
  private readonly appSecret: string;
  private readonly allowInsecureDev: boolean;

  constructor(config: MetaCloudProviderConfig) {
    this.accessToken = config.accessToken;
    this.phoneNumberId = config.phoneNumberId;
    this.verifyToken = config.verifyToken;
    this.appSecret = (config.appSecret || '').trim();
    this.allowInsecureDev = Boolean(config.allowInsecureDev);
  }

  public verifyWebhookChallenge(
    mode: string | undefined,
    token: string | undefined,
    challenge: string | undefined
  ): string | null {
    if (mode === 'subscribe' && token && token === this.verifyToken && challenge) {
      return challenge;
    }
    return null;
  }

  public verifySignature(req: WebhookRequest): boolean {
    if (!this.appSecret) {
      return this.allowInsecureDev;
    }

    const signatureHeader = getHeader(req.headers, 'x-hub-signature-256');
    if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
      return false;
    }

    const providedHex = signatureHeader.slice('sha256='.length).trim().toLowerCase();
    const expectedHex = crypto
      .createHmac('sha256', this.appSecret)
      .update(req.rawBody)
      .digest('hex')
      .toLowerCase();

    const sigBuf = Buffer.from(providedHex, 'utf8');
    const expBuf = Buffer.from(expectedHex, 'utf8');

    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }

  public parseIncomingWebhook(body: unknown): NormalizedMessage | null {
    const parsed = metaWebhookSchema.safeParse(body);
    if (!parsed.success) return null;

    const entry = parsed.data.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const msg = value?.messages?.[0];

    if (!msg) return null;

    const fromPhone = normalizePhoneToE164(msg.from);
    if (!fromPhone) return null;

    const toPhone =
      normalizePhoneToE164(value?.metadata?.display_phone_number) ?? undefined;
    const senderName = value?.contacts?.[0]?.profile?.name;

    let mediaType: MediaType = 'none';
    let hasMedia = false;
    let mediaRef: string | undefined;
    let mimeType: string | undefined;
    let textBody = msg.text?.body ?? '';

    if (msg.type === 'image' && msg.image) {
      hasMedia = true;
      mediaType = 'image';
      mediaRef = msg.image.id;
      mimeType = msg.image.mime_type;
      textBody = msg.image.caption ?? '';
    } else if (msg.type === 'document' && msg.document) {
      hasMedia = true;
      mediaType = 'document';
      mediaRef = msg.document.id;
      mimeType = msg.document.mime_type;
      textBody = msg.document.caption ?? '';
    } else if (msg.type === 'audio') {
      mediaType = 'audio';
    } else if (msg.type === 'video') {
      mediaType = 'video';
    }

    const parsedTs = msg.timestamp ? Number(msg.timestamp) : NaN;

    return {
      id: msg.id,
      provider: 'meta',
      fromPhone,
      toPhone,
      senderName,
      timestamp: Number.isFinite(parsedTs) ? parsedTs : Math.floor(Date.now() / 1000),
      body: textBody,
      hasMedia,
      mediaType,
      mediaRef,
      mimeType,
      rawPayload: body,
    };
  }

  public async downloadMedia(
    mediaId: string,
    fallbackMimeType = 'image/jpeg'
  ): Promise<MediaDownloadResult> {
    if (!mediaId) {
      throw new Error('Meta downloadMedia: mediaId vacío');
    }

    // Paso 1: Obtener URL temporal de Graph API
    const metaRes = await fetch(`${GRAPH_API_BASE}/${encodeURIComponent(mediaId)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!metaRes.ok) {
      throw new Error(`Meta media metadata error: HTTP ${metaRes.status}`);
    }

    const metaJson = metaMediaMetadataSchema.parse(await metaRes.json());

    // Paso 2: Descargar el binario con Bearer Token
    const fileRes = await fetch(metaJson.url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!fileRes.ok) {
      throw new Error(`Meta media binary download error: HTTP ${fileRes.status}`);
    }

    const arrayBuf = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const mimeType =
      metaJson.mime_type ||
      fileRes.headers.get('content-type')?.split(';')[0]?.trim() ||
      fallbackMimeType;

    return {
      buffer,
      base64: buffer.toString('base64'),
      mimeType,
    };
  }

  public async sendTextMessage(toPhoneE164: string, text: string): Promise<boolean> {
    if (!this.accessToken || !this.phoneNumberId) {
      throw new Error('Meta sendTextMessage: configuración incompleta');
    }

    const url = `${GRAPH_API_BASE}/${encodeURIComponent(this.phoneNumberId)}/messages`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: toMetaRecipient(toPhoneE164),
        type: 'text',
        text: {
          preview_url: false,
          body: text,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Meta sendText error: HTTP ${response.status} ${errText}`);
    }

    return true;
  }

  public async sendImageMessage(
    toPhoneE164: string,
    image: ImageMessagePayload
  ): Promise<boolean> {
    if (!this.accessToken || !this.phoneNumberId) {
      throw new Error('Meta sendImageMessage: configuración incompleta');
    }

    const url = `${GRAPH_API_BASE}/${encodeURIComponent(this.phoneNumberId)}/messages`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: toMetaRecipient(toPhoneE164),
        type: 'image',
        image: {
          link: image.url,
          caption: image.caption || '',
        },
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Meta sendImage error: HTTP ${response.status} ${errText}`);
    }

    return true;
  }
}
