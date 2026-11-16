/**
 * Funciones puras de normalización y filtrado para mensajería WhatsApp (WAHA / Meta).
 */

const IGNORED_JID_SUFFIXES = ['@g.us', '@broadcast', '@newsletter', '@lid'];

export function isIgnorableJid(jid: string | undefined | null): boolean {
  if (!jid || typeof jid !== 'string') return true;
  const trimmed = jid.trim().toLowerCase();
  if (!trimmed) return true;
  if (trimmed === 'status@broadcast') return true;
  return IGNORED_JID_SUFFIXES.some((suffix) => trimmed.endsWith(suffix));
}

/**
 * Normaliza un número o JID de WhatsApp a formato E.164 (+584248680233).
 * Retorna null si el JID debe ser ignorado (grupos, estados, @lid) o si el número no es válido.
 */
export function normalizePhoneToE164(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  if (isIgnorableJid(raw)) return null;

  // Quitar sufijos JID estándar (@c.us, @s.whatsapp.net)
  const withoutDomain = raw.split('@')[0];
  // Quitar caracteres no numéricos excepto +
  let digits = withoutDomain.replace(/[^\d]/g, '');

  if (!digits) return null;

  // Normalizar formato local venezolano (0412/0414/0416/0424/0426 -> 584...)
  if (digits.length === 11 && digits.startsWith('04')) {
    digits = `58${digits.slice(1)}`;
  }

  // Longitud válida E.164 (entre 8 y 15 dígitos)
  if (digits.length < 8 || digits.length > 15) {
    return null;
  }

  return `+${digits}`;
}

/**
 * Convierte un teléfono E.164 (+584248680233) a chatId de WAHA (584248680233@c.us).
 */
export function toWahaChatId(phoneE164: string): string {
  const digits = phoneE164.replace(/[^\d]/g, '');
  return `${digits}@c.us`;
}

/**
 * Convierte un teléfono E.164 (+584248680233) al formato sin '+' requerido por Meta Cloud API.
 */
export function toMetaRecipient(phoneE164: string): string {
  return phoneE164.replace(/[^\d]/g, '');
}

/**
 * Normaliza una referencia bancaria para usarla como clave de deduplicación.
 */
export function sanitizeReference(ref: string): string {
  return ref
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}
