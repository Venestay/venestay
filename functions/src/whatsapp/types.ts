import { z } from 'zod';
import type { firestore } from 'firebase-admin';

export const twilioWebhookSchema = z.object({
  MessageSid: z.string().min(1),
  AccountSid: z.string().min(1),
  From: z.string().min(1),
  To: z.string().min(1),
  Body: z.string().optional().default(''),
  ProfileName: z.string().optional().default('Usuario'),
  ButtonPayload: z.string().optional(),
  ListId: z.string().optional(),
  Latitude: z.string().optional(),
  Longitude: z.string().optional(),
  NumMedia: z.string().optional(),
});

export type TwilioWebhookPayload = z.infer<typeof twilioWebhookSchema> & Record<string, unknown>;

export interface SanitizedIncomingMessage {
  phoneNumber: string; // Formato E.164 sin "whatsapp:" ej: +584141234567
  body: string;
  senderName: string;
  /** Identificador del mensaje en el proveedor (Twilio MessageSid, WAHA id, etc.) */
  messageSid?: string;
  /** Solo Twilio */
  accountSid?: string;
  /** Payload original del proveedor (Twilio, WAHA o Meta) */
  rawPayload?: unknown;
}

export type WhatsAppBotPauseReason = 'OPERATOR_TAKEOVER' | 'HUMAN_REQUESTED';

export type WhatsAppStep =
  | 'MAIN_MENU'
  | 'STEP_1_DATES'
  | 'STEP_1_CHECKIN_MONTH'
  | 'STEP_1_CHECKIN_WEEK'
  | 'STEP_1_CHECKIN_DAY'
  | 'STEP_1_NIGHTS'
  | 'STEP_2_CAPACITY'
  | 'STEP_3_PRICE'
  | 'STEP_4_RESULT_AND_URL'
  | 'STEP_BOOKING_BREAKDOWN'
  | 'STEP_GUEST_DATA'
  | 'STEP_PAYMENT_GATEWAY'
  | 'STEP_BOOKING_COMPLETED'
  | 'LOOKUP_BOOKING'
  | 'HUMAN_AGENT';

export type WhatsAppCapacityKey = '1-2' | '3-4' | '5-8';

export type WhatsAppDateRangeKey =
  | 'this_weekend'
  | 'next_weekend'
  | 'next_week'
  | 'next_month'
  | 'flexible'
  | 'custom';

export const whatsAppCapacityKeySchema = z.enum(['1-2', '3-4', '5-8']);

export const whatsAppStepSchema = z.enum([
  'MAIN_MENU',
  'STEP_1_DATES',
  'STEP_1_CHECKIN_MONTH',
  'STEP_1_CHECKIN_WEEK',
  'STEP_1_CHECKIN_DAY',
  'STEP_1_NIGHTS',
  'STEP_2_CAPACITY',
  'STEP_3_PRICE',
  'STEP_4_RESULT_AND_URL',
  'STEP_BOOKING_BREAKDOWN',
  'STEP_GUEST_DATA',
  'STEP_PAYMENT_GATEWAY',
  'STEP_BOOKING_COMPLETED',
  'LOOKUP_BOOKING',
  'HUMAN_AGENT',
]);

export interface WhatsAppSessionDoc {
  phoneNumber: string;
  senderName?: string;
  currentStep: WhatsAppStep;
  city: 'Lechería';
  criteria: {
    dateRangeKey?: WhatsAppDateRangeKey;
    dateLabel?: string;
    customDates?: { checkIn: string; checkOut: string };
    selectedMonth?: string;
    selectedWeekStart?: string;
    selectedCheckIn?: string;
    nights?: number;
    capacityKey?: WhatsAppCapacityKey;
    selectedPriceRange?: string;
    matchedListingId?: string;
    shownListingIds?: string[];
    listingSnapshot?: {
      title: string;
      priceUsd: number;
      zone: string;
      url: string;
    };
    bookingBreakdown?: {
      totalAmount: number;
      deposit20: number;
      remaining80: number;
      nights: number;
      checkIn: string;
      checkOut: string;
    };
    guestFullName?: string;
    guestDocument?: string;
    guestKycRaw?: string;
    pendingBookingId?: string;
    bookingCode?: string;
    selectedPaymentMethod?: 'pago_movil' | 'binance' | 'zelle';
    invalidAttempts?: number;
  };
  lastInteractionAt: firestore.Timestamp;
  expiresAt: firestore.Timestamp;
  /** Epoch ms hasta el cual el bot permanece silenciado en este chat (canal WAHA) */
  botPausedUntil?: number;
  pausedReason?: WhatsAppBotPauseReason;
  /** Hash SHA-256 del último texto enviado por el bot (detección de eco fromMe) */
  lastBotReplyHash?: string;
  /** Hashes recientes (máx. 10) de textos enviados por el bot, para ecos de envíos múltiples */
  recentBotReplyHashes?: string[];
}

export interface BotInteractiveConfig {
  /** Content SID registrado en Twilio Content Builder (formato HX...) */
  contentSid?: string;
  /** Variables dinámicas para el cuerpo del template ej: { "1": "Luis", "2": "Lechería" } */
  contentVariables?: Record<string, string>;
  /** Tipo de componente interactivo de WhatsApp */
  interactiveType?: 'quick-reply' | 'list-picker' | 'card';
  /** Botones Quick Reply (máximo 3 según Meta) */
  buttons?: Array<{ id: string; title: string }>;
  /** Secciones para List Picker (hasta 10 opciones) */
  listSections?: Array<{
    title: string;
    rows: Array<{ id: string; title: string; description?: string }>;
  }>;
}

export interface BotStepResponse {
  nextStep: WhatsAppStep;
  /** Mensaje de texto enriquecido (también sirve como fallback si Content API falla) */
  textMessage: string;
  mediaUrl?: string;
  /** Configuración de mensaje interactivo nativo de WhatsApp vía Twilio Content API */
  interactive?: BotInteractiveConfig;
}

export interface ListingSearchResult {
  id: string;
  slug: string;
  title: string;
  description?: string;
  pricePerNight: number;
  city: string;
  location?: string;
  rating?: number;
  reviewsCount?: number;
  images: string[];
  amenities: string[];
  maxGuests: number;
  bedrooms?: number;
  baths?: number;
  url: string;
  isFallback?: boolean;
  requestedDates?: {
    checkIn: string;
    checkOut: string;
    nights: number;
    label: string;
  };
}

export interface BookingLookupResult {
  found: boolean;
  bookingId?: string;
  displayCode?: string;
  status?: string;
  listingTitle?: string;
  startDate?: string;
  endDate?: string;
  hostName?: string;
  hostPhone?: string;
  locationUrl?: string;
  totalAmount?: number;
  paidAmount?: number;
  remainingAmount?: number;
  message?: string;
}

export interface PriceRangeConfig {
  id: string;
  capacityKey: WhatsAppCapacityKey;
  label: string;
  minPrice: number;
  maxPrice: number;
  zone: string;
}
