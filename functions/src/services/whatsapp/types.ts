export type SupportedProvider = 'waha' | 'meta';

export type MediaType = 'image' | 'document' | 'audio' | 'video' | 'none';

export interface NormalizedMessage {
  id: string;
  provider: SupportedProvider;
  /** Teléfono en formato E.164 (ej: +584248680233) */
  fromPhone: string;
  toPhone?: string;
  senderName?: string;
  timestamp: number;
  body: string;
  hasMedia: boolean;
  mediaType: MediaType;
  /** URL directa en WAHA o mediaId en Meta Graph API */
  mediaRef?: string;
  mimeType?: string;
  rawPayload: unknown;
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

export interface WhatsAppProviderAdapter {
  readonly name: SupportedProvider;
  verifySignature(req: WebhookRequest): boolean;
  parseIncomingWebhook(body: unknown): NormalizedMessage | null;
  downloadMedia(mediaRef: string, fallbackMimeType?: string): Promise<MediaDownloadResult>;
  sendTextMessage(toPhoneE164: string, text: string): Promise<boolean>;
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
  | 'LOW_CONFIDENCE'
  | 'DUPLICATE_REFERENCE'
  | 'NOT_A_VOUCHER'
  | 'MISSING_REFERENCE';

export interface IntakeResult {
  processed: boolean;
  action:
    | 'IGNORED_NON_IMAGE'
    | 'IGNORED_NO_BOOKING'
    | 'QUOTA_EXCEEDED'
    | 'REJECTED_NOT_VOUCHER'
    | 'DUPLICATE_REFERENCE'
    | 'SUBMITTED_FOR_VERIFICATION';
  bookingId?: string;
  paymentId?: string;
  ocrFlags?: OCRFlag[];
}
