import type { WhatsAppStep } from '../../whatsapp/types';

export type SupportedProvider = 'waha' | 'meta';

export type MediaType = 'image' | 'document' | 'audio' | 'video' | 'none';

export interface NormalizedMessage {
  id: string;
  provider: SupportedProvider;
  /** Teléfono en formato E.164 (ej: +584248680233), o vacío si requiere resolución @lid */
  fromPhone: string;
  rawFromJid?: string;
  toPhone?: string;
  senderName?: string;
  timestamp: number;
  body: string;
  hasMedia: boolean;
  mediaType: MediaType;
  /** URL directa en WAHA o mediaId en Meta Graph API */
  mediaRef?: string;
  mimeType?: string;
  /** true cuando el evento entrante proviene de un voto en encuesta (poll.vote) */
  isPollVote?: boolean;
  /** rowId seleccionado cuando el usuario elige una opción de un menú sendList */
  selectedRowId?: string;
  rawPayload: unknown;
}

export interface PollMessagePayload {
  name: string;
  options: string[];
  multipleAnswers?: boolean;
}

export interface ListMessageRow {
  rowId: string;
  title: string;
  description?: string | null;
}

export interface ListMessageSection {
  title: string;
  rows: ListMessageRow[];
}

export interface ListMessagePayload {
  title: string;
  description: string;
  footer?: string;
  button: string;
  sections: ListMessageSection[];
}

export interface ImageMessagePayload {
  url: string;
  caption?: string;
  filename?: string;
  mimetype?: string;
}

export interface DocumentMessagePayload {
  base64: string;
  filename: string;
  mimetype?: string;
  caption?: string;
}

export interface WebhookRequest {
  headers: Record<string, string | string[] | undefined>;
  rawBody: Buffer;
  body: unknown;
}

export interface MediaDownloadResult {
  base64: string;
  mimeType: string;
  buffer: Buffer;
}

/** Mensaje saliente (fromMe) enviado desde el número vinculado: eco del bot u operador humano */
export interface OutgoingEcho {
  messageId: string;
  /** Teléfono E.164 del chat (contraparte), o vacío si requiere resolución @lid */
  chatPhone: string;
  rawChatJid?: string;
  body: string;
  source?: 'api' | 'app';
}

export interface WhatsAppProviderAdapter {
  readonly name: SupportedProvider;
  verifySignature(req: WebhookRequest): boolean;
  parseIncomingWebhook(body: unknown): NormalizedMessage | null;
  parseOutgoingEcho?(body: unknown): OutgoingEcho | null;
  resolveSenderPhone?(rawFromJid: string): Promise<string | null>;
  downloadMedia(mediaRef: string, fallbackMimeType?: string): Promise<MediaDownloadResult>;
  sendTextMessage(toPhoneE164: string, text: string): Promise<boolean>;
  sendPollMessage?(toPhoneE164: string, poll: PollMessagePayload): Promise<boolean>;
  sendListMessage?(toPhoneE164: string, list: ListMessagePayload): Promise<boolean>;
  sendImageMessage?(toPhoneE164: string, image: ImageMessagePayload): Promise<boolean>;
  sendDocumentMessage?(toPhoneE164: string, doc: DocumentMessagePayload): Promise<boolean>;
}

export type PaymentMethodOCR =
  | 'PAGO_MOVIL'
  | 'TRANSFERENCIA'
  | 'ZELLE'
  | 'BINANCE'
  | 'OTRO';

export type OCRConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface PaymentOCRResult {
  isPaymentVoucher: boolean;
  paymentMethod: PaymentMethodOCR;
  reference: string;
  amount: number;
  currency: 'VES' | 'USD';
  date: string | null;
  issuingBank: string | null;
  confidence: OCRConfidence;
  rawSummary: string;
}

export type OCRFlag =
  | 'OCR_FAILED'
  | 'OCR_SKIPPED'
  | 'LOW_CONFIDENCE'
  | 'DUPLICATE_REFERENCE'
  | 'NOT_A_VOUCHER'
  | 'MISSING_REFERENCE';

export type IntakeAction =
  | 'BOT_REPLIED'
  | 'UNSUPPORTED_MEDIA_REPLIED'
  | 'OPERATOR_TAKEOVER'
  | 'IGNORED_BOT_ECHO'
  | 'IGNORED_BOT_PAUSED'
  | 'IGNORED_NOT_ALLOWLISTED'
  | 'IGNORED_EMPTY_POLL_VOTE'
  | 'IGNORED_UNRESOLVED_SENDER'
  | 'IGNORED_NON_IMAGE'
  | 'IGNORED_NO_BOOKING'
  | 'QUOTA_EXCEEDED'
  | 'REJECTED_NOT_VOUCHER'
  | 'DUPLICATE_REFERENCE'
  | 'SUBMITTED_FOR_VERIFICATION';

export interface IntakeResult {
  processed: boolean;
  action: IntakeAction;
  bookingId?: string;
  paymentId?: string;
  ocrFlags?: OCRFlag[];
  nextStep?: WhatsAppStep;
}
