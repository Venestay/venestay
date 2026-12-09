import crypto from 'node:crypto';
import { z } from 'zod';
import {
  DocumentMessagePayload,
  ImageMessagePayload,
  ListMessagePayload,
  MediaDownloadResult,
  MediaType,
  NormalizedMessage,
  OutgoingEcho,
  PollMessagePayload,
  WebhookRequest,
  WhatsAppProviderAdapter,
} from '../types';
import { normalizePhoneToE164, toWahaChatId } from '../normalize';

const wahaMediaSchema = z.object({
  url: z.string().nullable().optional(),
  mimetype: z.string().nullable().optional(),
  filename: z.string().nullable().optional(),
});

const wahaPayloadSchema = z.object({
  id: z.string().min(1),
  timestamp: z.number().optional(),
  from: z.string().min(1),
  to: z.string().nullable().optional(),
  fromMe: z.boolean().optional().default(false),
  body: z.string().nullable().optional().default(''),
  hasMedia: z.boolean().optional().default(false),
  media: wahaMediaSchema.nullable().optional(),
  source: z.enum(['api', 'app']).nullable().optional().catch(undefined),
  _data: z
    .object({
      notifyName: z.string().nullable().optional(),
      key: z
        .object({
          remoteJidAlt: z.string().nullable().optional(),
          participantAlt: z.string().nullable().optional(),
        })
        .passthrough()
        .optional(),
      message: z
        .object({
          listResponseMessage: z
            .object({
              singleSelectReply: z
                .object({
                  selectedRowId: z.string().nullable().optional(),
                })
                .passthrough()
                .optional(),
            })
            .passthrough()
            .optional(),
        })
        .passthrough()
        .optional(),
    })
    .passthrough()
    .optional(),
});

const wahaWebhookSchema = z.object({
  event: z.string().min(1),
  session: z.string().optional().default('default'),
  payload: wahaPayloadSchema.optional(),
});

const wahaPollVoteNestedSchema = z.object({
  poll: z
    .object({
      id: z.string().optional(),
      to: z.string().nullable().optional(),
      from: z.string().nullable().optional(),
      fromMe: z.boolean().optional(),
    })
    .passthrough()
    .optional(),
  vote: z
    .object({
      id: z.string().optional(),
      to: z.string().nullable().optional(),
      from: z.string().nullable().optional(),
      fromMe: z.boolean().optional(),
      selectedOptions: z.array(z.string()).optional(),
      timestamp: z.number().optional(),
    })
    .passthrough(),
});

const wahaPollVoteFlatSchema = z.object({
  id: z.string().optional(),
  pollMessageId: z.string().optional(),
  chatId: z.string().nullable().optional(),
  sender: z.string().nullable().optional(),
  from: z.string().nullable().optional(),
  fromMe: z.boolean().optional(),
  selectedOptions: z.array(z.string()).optional(),
  timestamp: z.number().optional(),
});

const wahaPollVoteEventSchema = z.object({
  event: z.literal('poll.vote'),
  session: z.string().optional().default('default'),
  payload: z.union([wahaPollVoteNestedSchema, wahaPollVoteFlatSchema]),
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
    const pollParsed = wahaPollVoteEventSchema.safeParse(body);
    if (pollParsed.success) {
      return this.parsePollVotePayload(pollParsed.data.payload, body);
    }

    const parsed = wahaWebhookSchema.safeParse(body);
    if (!parsed.success) return null;

    const { event, payload } = parsed.data;
    if (event !== 'message' && event !== 'message.any') return null;
    if (!payload || payload.fromMe) return null;

    const isLid = payload.from.trim().toLowerCase().endsWith('@lid');
    let fromPhone = normalizePhoneToE164(payload.from);

    if (!fromPhone && isLid) {
      fromPhone =
        normalizePhoneToE164(payload._data?.key?.remoteJidAlt) ??
        normalizePhoneToE164(payload._data?.key?.participantAlt);
    }

    if (!fromPhone && !isLid) return null;

    const toPhone = normalizePhoneToE164(payload.to) ?? undefined;
    const mimeType = payload.media?.mimetype ?? undefined;
    const hasMedia = Boolean(payload.hasMedia && payload.media?.url);
    const mediaType: MediaType = hasMedia ? resolveMediaType(mimeType) : 'none';

    const selectedRowId =
      payload._data?.message?.listResponseMessage?.singleSelectReply?.selectedRowId?.trim() ||
      undefined;

    return {
      id: payload.id,
      provider: 'waha',
      fromPhone: fromPhone ?? '',
      rawFromJid: !fromPhone && isLid ? payload.from : undefined,
      toPhone,
      senderName: payload._data?.notifyName ?? undefined,
      timestamp: payload.timestamp ?? Math.floor(Date.now() / 1000),
      body: payload.body ?? '',
      hasMedia,
      mediaType,
      mediaRef: payload.media?.url ?? undefined,
      mimeType,
      selectedRowId,
      rawPayload: body,
    };
  }

  public parseOutgoingEcho(body: unknown): OutgoingEcho | null {
    const parsed = wahaWebhookSchema.safeParse(body);
    if (!parsed.success) return null;

    const { event, payload } = parsed.data;
    if (event !== 'message.any') return null;
    if (!payload || !payload.fromMe) return null;

    const rawTo = (payload.to ?? '').trim();
    if (!rawTo) return null;

    const isLid = rawTo.toLowerCase().endsWith('@lid');
    let chatPhone = normalizePhoneToE164(rawTo);
    if (!chatPhone && isLid) {
      chatPhone = normalizePhoneToE164(payload._data?.key?.remoteJidAlt);
    }
    // Grupos, estados y canales no aplican
    if (!chatPhone && !isLid) return null;

    return {
      messageId: payload.id,
      chatPhone: chatPhone ?? '',
      rawChatJid: !chatPhone && isLid ? rawTo : undefined,
      body: payload.body ?? '',
      source: payload.source ?? undefined,
    };
  }

  public async resolveSenderPhone(rawFromJid: string): Promise<string | null> {
    if (!this.baseUrl || !this.apiKey || !rawFromJid) return null;
    try {
      const url = `${this.baseUrl}/api/${encodeURIComponent(
        this.session
      )}/lids/${encodeURIComponent(rawFromJid)}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'X-Api-Key': this.apiKey },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return null;
      const data = (await response.json()) as { pn?: string };
      return normalizePhoneToE164(data.pn);
    } catch {
      return null;
    }
  }

  public async downloadMedia(
    mediaRef: string,
    fallbackMimeType = 'image/jpeg'
  ): Promise<MediaDownloadResult> {
    if (!mediaRef) {
      throw new Error('WAHA downloadMedia: mediaRef vacío');
    }

    let resolvedUrl = mediaRef.startsWith('/')
      ? `${this.baseUrl}${mediaRef}`
      : mediaRef;

    // Si WAHA emite URLs internas (http://localhost:3002/api/files/...), reescribir el origen al WAHA_BASE_URL público
    if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?\//i.test(resolvedUrl) && this.baseUrl) {
      const parsed = new URL(resolvedUrl);
      resolvedUrl = `${this.baseUrl}${parsed.pathname}${parsed.search}`;
    }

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

  public async sendPollMessage(
    toPhoneE164: string,
    poll: PollMessagePayload
  ): Promise<boolean> {
    if (!this.baseUrl || !this.apiKey) {
      throw new Error('WAHA sendPollMessage: configuración incompleta');
    }

    const url = `${this.baseUrl}/api/sendPoll`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({
        session: this.session,
        chatId: toWahaChatId(toPhoneE164),
        poll: {
          name: poll.name,
          options: poll.options,
          multipleAnswers: poll.multipleAnswers ?? false,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`WAHA sendPoll error: HTTP ${response.status} ${errText}`);
    }

    return true;
  }

  public async sendListMessage(
    toPhoneE164: string,
    list: ListMessagePayload
  ): Promise<boolean> {
    if (!this.baseUrl || !this.apiKey) {
      throw new Error('WAHA sendListMessage: configuración incompleta');
    }

    const url = `${this.baseUrl}/api/sendList`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({
        session: this.session,
        chatId: toWahaChatId(toPhoneE164),
        message: {
          title: list.title,
          description: list.description,
          footer: list.footer ?? '',
          button: list.button,
          sections: list.sections.map((sec) => ({
            title: sec.title,
            rows: sec.rows.map((row) => ({
              title: row.title,
              rowId: row.rowId,
              description: row.description ?? null,
            })),
          })),
        },
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`WAHA sendList error: HTTP ${response.status} ${errText}`);
    }

    return true;
  }

  public async sendImageMessage(
    toPhoneE164: string,
    image: ImageMessagePayload
  ): Promise<boolean> {
    if (!this.baseUrl || !this.apiKey) {
      throw new Error('WAHA sendImageMessage: configuración incompleta');
    }
    if (!image.url) {
      throw new Error('WAHA sendImageMessage: url vacía');
    }

    const url = `${this.baseUrl}/api/sendImage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({
        session: this.session,
        chatId: toWahaChatId(toPhoneE164),
        file: {
          url: image.url,
          mimetype: image.mimetype ?? 'image/jpeg',
          filename: image.filename ?? 'venestay-property.jpg',
        },
        caption: image.caption ?? '',
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`WAHA sendImage error: HTTP ${response.status} ${errText}`);
    }

    return true;
  }

  public async sendDocumentMessage(
    toPhoneE164: string,
    doc: DocumentMessagePayload
  ): Promise<boolean> {
    if (!this.baseUrl || !this.apiKey) {
      throw new Error('WAHA sendDocumentMessage: configuración incompleta');
    }
    if (!doc.base64) {
      throw new Error('WAHA sendDocumentMessage: base64 vacío');
    }

    const url = `${this.baseUrl}/api/sendFile`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({
        session: this.session,
        chatId: toWahaChatId(toPhoneE164),
        file: {
          mimetype: doc.mimetype ?? 'application/pdf',
          filename: doc.filename || 'VeneStay-Reserva.pdf',
          data: doc.base64,
        },
        caption: doc.caption ?? '',
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`WAHA sendFile error: HTTP ${response.status} ${errText}`);
    }

    return true;
  }

  private parsePollVotePayload(
    payload: z.infer<typeof wahaPollVoteNestedSchema> | z.infer<typeof wahaPollVoteFlatSchema>,
    rawBody: unknown
  ): NormalizedMessage | null {
    const isNested = 'vote' in payload;
    const vote = isNested ? payload.vote : payload;
    if (vote.fromMe) return null;

    const selected = (vote.selectedOptions ?? [])
      .map((opt) => opt.trim())
      .filter((opt) => opt.length > 0);
    if (selected.length === 0) return null;

    const rawFrom = (
      (isNested ? vote.from ?? payload.poll?.to : payload.sender ?? payload.from ?? payload.chatId) ??
      ''
    ).trim();
    if (!rawFrom) return null;

    const isLid = rawFrom.toLowerCase().endsWith('@lid');
    const fromPhone = normalizePhoneToE164(rawFrom);
    // Ignora grupos (@g.us), canales y estados
    if (!fromPhone && !isLid) return null;

    const ts = vote.timestamp ?? Math.floor(Date.now() / 1000);
    const pollId = isNested ? payload.poll?.id ?? vote.id : payload.pollMessageId ?? payload.id;
    const voteId =
      vote.id || `pollvote_${pollId || 'unknown'}_${selected[0]}_${ts}`;

    return {
      id: voteId,
      provider: 'waha',
      fromPhone: fromPhone ?? '',
      rawFromJid: !fromPhone && isLid ? rawFrom : undefined,
      timestamp: ts,
      body: selected[0],
      hasMedia: false,
      mediaType: 'none',
      isPollVote: true,
      rawPayload: rawBody,
    };
  }
}
