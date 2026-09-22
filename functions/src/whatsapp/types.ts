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
  messageSid: string;
  accountSid: string;
  rawPayload: TwilioWebhookPayload;
}

export type WhatsAppStep =
  | 'MAIN_MENU'
  | 'STEP_1_DATES'
  | 'STEP_2_CAPACITY'
  | 'STEP_3_PRICE'
  | 'STEP_4_RESULT_AND_URL'
  | 'LOOKUP_BOOKING'
  | 'HUMAN_AGENT';

export type WhatsAppCapacityKey = '1-2' | '3-4' | '5-8';

export type WhatsAppDateRangeKey =
  | 'this_weekend'
  | 'next_week'
  | 'next_month'
  | 'flexible'
  | 'custom';

export const whatsAppCapacityKeySchema = z.enum(['1-2', '3-4', '5-8']);

export const whatsAppStepSchema = z.enum([
  'MAIN_MENU',
  'STEP_1_DATES',
  'STEP_2_CAPACITY',
  'STEP_3_PRICE',
  'STEP_4_RESULT_AND_URL',
  'LOOKUP_BOOKING',
  'HUMAN_AGENT'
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
    capacityKey?: WhatsAppCapacityKey;
    selectedPriceRange?: string;
    matchedListingId?: string;
    listingSnapshot?: {
      title: string;
      priceUsd: number;
      zone: string;
      url: string;
    };
  };
  lastInteractionAt: firestore.Timestamp;
  expiresAt: firestore.Timestamp;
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
