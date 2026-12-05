export interface WhatsAppBotFeatures {
  conversationalBot: boolean;
  paymentOcrIntake: boolean;
  sendMediaImages: boolean;
  gallery: boolean;
  kycStrictValidation: boolean;
  idPhotoUpload: boolean;
  autoPdfVoucher: boolean;
  opsWhatsAppAlerts: boolean;
  bookingLookupMenu: boolean;
}

function parseBoolEnv(raw: string | undefined, defaultValue: boolean): boolean {
  if (raw === undefined || raw.trim() === '') return defaultValue;
  const normalized = raw.trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return defaultValue;
}

/**
 * Feature flags desmontables del Bot WhatsApp ("Torre Jenga").
 * Permite encender o apagar piezas individuales sin romper el flujo principal.
 */
export function getWhatsAppBotFeatures(
  overrides: Partial<WhatsAppBotFeatures> = {},
  env: NodeJS.ProcessEnv = process.env
): WhatsAppBotFeatures {
  return {
    conversationalBot: parseBoolEnv(env.WA_BOT_CONVERSATIONAL, true),
    paymentOcrIntake: parseBoolEnv(env.WA_BOT_PAYMENT_OCR, true),
    sendMediaImages: parseBoolEnv(env.WA_BOT_SEND_IMAGES, true),
    gallery: parseBoolEnv(env.WA_BOT_GALLERY, false),
    kycStrictValidation: parseBoolEnv(env.WA_BOT_KYC_STRICT, true),
    idPhotoUpload: parseBoolEnv(env.WA_BOT_ID_PHOTO, false),
    autoPdfVoucher: parseBoolEnv(env.WA_BOT_AUTO_PDF, false),
    opsWhatsAppAlerts: parseBoolEnv(env.WA_OPS_ALERTS_ENABLED, false),
    bookingLookupMenu: parseBoolEnv(env.WA_BOT_BOOKING_LOOKUP, false),
    ...overrides,
  };
}
