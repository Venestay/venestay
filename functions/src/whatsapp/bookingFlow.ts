import crypto from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import * as functions from 'firebase-functions';
import { db } from '../config/db';
import type { WhatsAppDateRangeKey } from './types';

export interface ParsedStayDates {
  dateRangeKey: WhatsAppDateRangeKey;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  nights: number;
  dateLabel: string;
}

export interface EscrowBreakdown {
  pricePerNight: number;
  nights: number;
  totalAmount: number;
  deposit20: number;
  remaining80: number;
}

export interface MiniKycResult {
  valid: boolean;
  guestFullName: string;
  guestDocument: string;
  rawText: string;
  errorMessage?: string;
}

export type WhatsAppPaymentMethodKey = 'pago_movil' | 'binance' | 'zelle';

export interface CustodyPaymentAccounts {
  usdtRateBs?: number;
  pagoMovil: {
    enabled?: boolean;
    bank: string;
    phone: string;
    rif: string;
    holder: string;
  };
  zelle: {
    enabled?: boolean;
    email: string;
    holder: string;
  };
  binance?: {
    enabled?: boolean;
    emailOrId: string;
    binanceId?: string;
    holder: string;
  };
}

export interface CreateWhatsAppBookingParams {
  listingId: string;
  guestPhone: string;
  guestFullName: string;
  guestDocument: string;
  guestKycRaw: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  capacityKey?: string;
}

export type CreateWhatsAppBookingResult =
  | {
      ok: true;
      bookingId: string;
      bookingCode: string;
      listingTitle: string;
      breakdown: EscrowBreakdown;
      paymentExpiresAt: string;
    }
  | {
      ok: false;
      reason: 'LISTING_NOT_FOUND' | 'DATES_UNAVAILABLE' | 'INVALID_DATES' | 'EXISTING_PENDING_BOOKING';
      message: string;
      existingBookingCode?: string;
    };

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function formatIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function addDaysUtc(base: Date, days: number): Date {
  const copy = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()));
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function diffNights(checkInIso: string, checkOutIso: string): number {
  const start = new Date(`${checkInIso}T00:00:00Z`);
  const end = new Date(`${checkOutIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

function buildValidDateUtc(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return formatIsoDate(dt);
}

/**
 * Parsea fechas concretas escritas por el usuario (ej: "25/11 al 28/11", "2026-11-25 al 2026-11-28")
 * o convierte los atajos rápidos (1, 2, 3) en fechas reales concretas YYYY-MM-DD.
 */
export function parseStayDates(rawInput: string, now: Date = new Date()): ParsedStayDates | null {
  const clean = rawInput
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  // 1. Intentar formato ISO: YYYY-MM-DD ... YYYY-MM-DD
  const isoMatches = clean.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g);
  if (isoMatches && isoMatches.length >= 2) {
    const [y1, m1, d1] = isoMatches[0].split('-').map(Number);
    const [y2, m2, d2] = isoMatches[1].split('-').map(Number);
    const checkIn = buildValidDateUtc(y1, m1, d1);
    const checkOut = buildValidDateUtc(y2, m2, d2);
    if (!checkIn || !checkOut) return null;
    const nights = diffNights(checkIn, checkOut);
    if (nights < 1 || nights > 60) return null;
    return {
      dateRangeKey: 'custom',
      checkIn,
      checkOut,
      nights,
      dateLabel: `${formatDisplayDate(checkIn)} al ${formatDisplayDate(checkOut)} (${nights} ${nights === 1 ? 'noche' : 'noches'})`,
    };
  }

  // 2. Intentar formato DD/MM[/YYYY] ... DD/MM[/YYYY] o DD-MM[-YYYY]
  const dmMatches = [...clean.matchAll(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/g)];
  if (dmMatches.length >= 2) {
    const baseYear = todayUtc.getUTCFullYear();
    const parseMatch = (m: RegExpMatchArray, fallbackYear: number): string | null => {
      const day = Number(m[1]);
      const month = Number(m[2]);
      let year = fallbackYear;
      if (m[3]) {
        year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      }
      return buildValidDateUtc(year, month, day);
    };

    const checkIn = parseMatch(dmMatches[0], baseYear);
    if (!checkIn) return null;
    const checkInYear = Number(checkIn.slice(0, 4));
    let checkOut = parseMatch(dmMatches[1], checkInYear);
    if (!checkOut) return null;

    // Si el usuario escribió "28/12 al 02/01" sin año, avanzar el año de salida automáticamente
    if (!dmMatches[1][3] && checkOut <= checkIn) {
      checkOut = parseMatch(dmMatches[1], checkInYear + 1);
      if (!checkOut) return null;
    }

    const nights = diffNights(checkIn, checkOut);
    if (nights < 1 || nights > 60) return null;

    return {
      dateRangeKey: 'custom',
      checkIn,
      checkOut,
      nights,
      dateLabel: `${formatDisplayDate(checkIn)} al ${formatDisplayDate(checkOut)} (${nights} ${nights === 1 ? 'noche' : 'noches'})`,
    };
  }

  // 3. Atajos rápidos convertidos a fechas reales
  if (
    clean === '1' ||
    clean === 'date_weekend' ||
    clean.includes('fin de semana') ||
    clean.includes('weekend')
  ) {
    // Próximo viernes (5) → domingo (7) = 2 noches
    const dow = todayUtc.getUTCDay(); // 0=Dom ... 5=Vie ... 6=Sab
    const daysUntilFriday = (5 - dow + 7) % 7 || 7;
    const checkInDate = addDaysUtc(todayUtc, daysUntilFriday);
    const checkOutDate = addDaysUtc(checkInDate, 2);
    const checkIn = formatIsoDate(checkInDate);
    const checkOut = formatIsoDate(checkOutDate);
    return {
      dateRangeKey: 'this_weekend',
      checkIn,
      checkOut,
      nights: 2,
      dateLabel: `Este fin de semana (${formatDisplayDate(checkIn)} al ${formatDisplayDate(checkOut)}, 2 noches)`,
    };
  }

  if (
    clean === '2' ||
    clean === 'date_next_week' ||
    clean.includes('proxima semana') ||
    clean.includes('semana')
  ) {
    // Próximo lunes → jueves = 3 noches
    const dow = todayUtc.getUTCDay();
    const daysUntilMonday = (1 - dow + 7) % 7 || 7;
    const checkInDate = addDaysUtc(todayUtc, daysUntilMonday);
    const checkOutDate = addDaysUtc(checkInDate, 3);
    const checkIn = formatIsoDate(checkInDate);
    const checkOut = formatIsoDate(checkOutDate);
    return {
      dateRangeKey: 'next_week',
      checkIn,
      checkOut,
      nights: 3,
      dateLabel: `Próxima semana (${formatDisplayDate(checkIn)} al ${formatDisplayDate(checkOut)}, 3 noches)`,
    };
  }

  if (
    clean === '3' ||
    clean === 'date_flexible' ||
    clean.includes('flexible') ||
    clean.includes('mes')
  ) {
    const checkInDate = addDaysUtc(todayUtc, 30);
    const checkOutDate = addDaysUtc(checkInDate, 3);
    const checkIn = formatIsoDate(checkInDate);
    const checkOut = formatIsoDate(checkOutDate);
    return {
      dateRangeKey: 'flexible',
      checkIn,
      checkOut,
      nights: 3,
      dateLabel: `Próximo mes (${formatDisplayDate(checkIn)} al ${formatDisplayDate(checkOut)}, 3 noches)`,
    };
  }

  return null;
}

/**
 * Cálculo financiero 100% server-side bajo el esquema Escrow 20/80 de VeneStay.
 */
export function calculateEscrowBreakdown(
  pricePerNightUsd: number,
  nights: number
): EscrowBreakdown {
  const safePrice = Math.max(0, Number.isFinite(pricePerNightUsd) ? pricePerNightUsd : 0);
  const safeNights = Math.max(1, Math.floor(Number.isFinite(nights) ? nights : 1));
  const totalAmount = round2(safePrice * safeNights);
  const deposit20 = round2(totalAmount * 0.2);
  const remaining80 = round2(totalAmount - deposit20);

  return {
    pricePerNight: safePrice,
    nights: safeNights,
    totalAmount,
    deposit20,
    remaining80,
  };
}

/**
 * Mini-KYC conversacional en texto (sin cruce contra usuarios web).
 * - strictValidation=false (default en pruebas): acepta texto libre >= 3 chars y extrae heurísticamente documento y nombre.
 * - strictValidation=true (futuro): exige al menos 2 palabras de nombre y documento válido.
 */
export function parseGuestMiniKyc(
  rawInput: string,
  options: { strictValidation: boolean } = { strictValidation: true }
): MiniKycResult {
  const cleaned = rawInput.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 3) {
    return {
      valid: false,
      guestFullName: '',
      guestDocument: '',
      rawText: cleaned,
      errorMessage:
        'Por favor escribe tu *Nombre Completo y Cédula o Pasaporte* (ej: `Carlos Rodriguez V-18234567`).',
    };
  }

  // Buscar patrón de cédula venezolana, DNI o pasaporte (V-12345678, E-12345678, P-..., o 6-10 dígitos)
  const docRegex = /\b(?:[VEJPvejp][-\s.]?\d{5,10}|[Pp][Aa][Ss]?[-\s.]?[A-Za-z0-9]{5,12}|\d{6,10})\b/;
  const docMatch = cleaned.match(docRegex);
  const extractedDoc = docMatch ? docMatch[0].toUpperCase().replace(/\s+/g, '') : '';

  const namePart = docMatch
    ? cleaned
        .replace(docMatch[0], ' ')
        .replace(/[,;:|/-]+/g, ' ')
        .replace(/\b(?:ci|c\.i\.|cedula|cédula|dni|id|rut|doc|documento|pasaporte|nro|num|numero|número)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    : cleaned
        .replace(/[,;:|/-]+/g, ' ')
        .replace(/\b(?:ci|c\.i\.|cedula|cédula|dni|id|rut|doc|documento|pasaporte)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();

  if (options.strictValidation) {
    const rawWords = namePart ? namePart.split(' ') : [];
    const alphaWordRegex = /^[a-záéíóúüñ]{2,}$/i;
    const validAlphaWords = rawWords.filter((w) => alphaWordRegex.test(w));

    if (!extractedDoc && validAlphaWords.length < 2) {
      return {
        valid: false,
        guestFullName: namePart,
        guestDocument: extractedDoc,
        rawText: cleaned,
        errorMessage:
          'Necesitamos tu *Nombre y Apellido* junto con tu *Cédula, DNI o Pasaporte* (ej: `Carlos Rodriguez V-18234567`) para validar el titular del pago.',
      };
    }

    if (!extractedDoc) {
      return {
        valid: false,
        guestFullName: namePart,
        guestDocument: '',
        rawText: cleaned,
        errorMessage:
          'Falta tu *Cédula, DNI o Pasaporte*. Escribe tu Nombre, Apellido y documento en un solo mensaje (ej: `Carlos Rodriguez V-18234567`).',
      };
    }

    if (validAlphaWords.length < 2 || rawWords.length !== validAlphaWords.length) {
      return {
        valid: false,
        guestFullName: namePart,
        guestDocument: extractedDoc,
        rawText: cleaned,
        errorMessage:
          'Falta tu *Nombre y Apellido* completo (sin símbolos ni números). Ejemplo: `Carlos Rodriguez V-18234567`.',
      };
    }

    if (validAlphaWords.length > 5) {
      return {
        valid: false,
        guestFullName: namePart,
        guestDocument: extractedDoc,
        rawText: cleaned,
        errorMessage:
          'Por favor escribe *solo* tu Nombre, Apellido y Cédula/Pasaporte (ej: `Carlos Rodriguez V-18234567`).',
      };
    }
  }

  return {
    valid: true,
    guestFullName: namePart || cleaned,
    guestDocument: extractedDoc || 'PENDIENTE_PRUEBA',
    rawText: cleaned,
  };
}

export function capacityKeyToGuests(capacityKey?: string): number {
  switch (capacityKey) {
    case '1-2':
      return 2;
    case '3-4':
      return 4;
    case '5-8':
      return 8;
    default:
      return 2;
  }
}

export function generateWhatsAppBookingCode(): string {
  const raw = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  return `VEN-${raw}`;
}

export function datesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA < endB && startB < endA;
}

/**
 * Lee cuentas de custodia oficiales desde config/venestay_payments en Firestore,
 * con fallback institucional seguro para pruebas locales / sandbox.
 */
export async function getCustodyPaymentAccounts(): Promise<CustodyPaymentAccounts> {
  const envRate = Number(process.env.VENESTAY_USDT_RATE_BS);
  const fallbackRate = Number.isFinite(envRate) && envRate > 0 ? envRate : undefined;

  const fallback: CustodyPaymentAccounts = {
    ...(fallbackRate ? { usdtRateBs: fallbackRate } : {}),
    pagoMovil: {
      enabled: true,
      bank: process.env.VENESTAY_PM_BANK || 'Banesco (0134)',
      phone: process.env.VENESTAY_PM_PHONE || '0424-8680233',
      rif: process.env.VENESTAY_PM_RIF || 'J-50000000-0',
      holder: process.env.VENESTAY_PM_HOLDER || 'VeneStay C.A.',
    },
    zelle: {
      enabled: true,
      email: process.env.VENESTAY_ZELLE_EMAIL || 'pagos-custodia@venestay.com',
      holder: process.env.VENESTAY_ZELLE_HOLDER || 'VeneStay LLC',
    },
    binance: {
      enabled: true,
      emailOrId: process.env.VENESTAY_BINANCE_ID || 'pagos-usdt@venestay.com',
      ...(process.env.VENESTAY_BINANCE_UID ? { binanceId: process.env.VENESTAY_BINANCE_UID } : {}),
      holder: process.env.VENESTAY_BINANCE_HOLDER || 'VeneStay',
    },
  };

  try {
    const snap = await db.collection('config').doc('venestay_payments').get();
    if (!snap.exists) return fallback;

    const d = snap.data() || {};
    const fsRate = Number(d.usdtRateBs ?? d.usdtRate ?? d.exchangeRateUsdt);
    const usdtRateBs = Number.isFinite(fsRate) && fsRate > 0 ? fsRate : fallbackRate;
    const binanceEmailOrId = d.binance?.emailOrId || d.binance?.email || d.binance?.binanceId || d.binanceEmail || d.binanceId;

    return {
      ...(usdtRateBs ? { usdtRateBs } : {}),
      pagoMovil: {
        enabled: d.pagoMovil?.enabled !== false,
        bank: d.pagoMovil?.bank || d.pagoMovilBank || fallback.pagoMovil.bank,
        phone: d.pagoMovil?.phone || d.pagoMovilPhone || fallback.pagoMovil.phone,
        rif: d.pagoMovil?.rif || d.pagoMovil?.cedula || d.pagoMovilRif || fallback.pagoMovil.rif,
        holder: d.pagoMovil?.holder || d.pagoMovilHolder || fallback.pagoMovil.holder,
      },
      zelle: {
        enabled: d.zelle?.enabled !== false,
        email: d.zelle?.email || d.zelleEmail || fallback.zelle.email,
        holder: d.zelle?.holder || d.zelleHolder || fallback.zelle.holder,
      },
      ...(binanceEmailOrId
        ? {
            binance: {
              enabled: d.binance?.enabled !== false,
              emailOrId: String(binanceEmailOrId),
              binanceId: d.binance?.binanceId ? String(d.binance.binanceId) : undefined,
              holder: d.binance?.holder || 'VeneStay',
            },
          }
        : {}),
    };
  } catch (err) {
    functions.logger.warn('getCustodyPaymentAccounts: usando fallback por error en Firestore', {
      error: err instanceof Error ? err.message : String(err),
    });
    return fallback;
  }
}

/**
 * Crea la reserva real en bookings/{id} con status PENDING_PAYMENT y cálculo 20/80 server-side.
 * Compatible con WhatsAppPaymentIntake, lookupBookingByPhoneService y el Dashboard Admin.
 */
export async function createWhatsAppPendingBooking(
  params: CreateWhatsAppBookingParams
): Promise<CreateWhatsAppBookingResult> {
  const nights = diffNights(params.checkIn, params.checkOut);
  if (nights < 1 || nights > 60) {
    return {
      ok: false,
      reason: 'INVALID_DATES',
      message: 'Las fechas seleccionadas no son válidas. Por favor elige nuevas fechas.',
    };
  }

  const listingSnap = await db.collection('listings').doc(params.listingId).get();
  if (!listingSnap.exists) {
    return {
      ok: false,
      reason: 'LISTING_NOT_FOUND',
      message: 'La propiedad seleccionada ya no se encuentra disponible.',
    };
  }

  const listing = listingSnap.data() || {};
  const pricePerNight = typeof listing.pricePerNight === 'number' ? listing.pricePerNight : 50;
  const breakdown = calculateEscrowBreakdown(pricePerNight, nights);

  const nowIso = new Date().toISOString();

  // Evitar múltiples reservas PENDING_PAYMENT simultáneas del mismo número
  const existingPendingSnap = await db
    .collection('bookings')
    .where('guestPhone', '==', params.guestPhone)
    .where('status', '==', 'PENDING_PAYMENT')
    .limit(5)
    .get();

  const activeExisting = existingPendingSnap.docs.find((doc) => {
    const b = doc.data();
    return typeof b.paymentExpiresAt !== 'string' || b.paymentExpiresAt >= nowIso;
  });

  if (activeExisting) {
    const existingData = activeExisting.data();
    const existingCode =
      typeof existingData.bookingCode === 'string' && existingData.bookingCode
        ? existingData.bookingCode
        : activeExisting.id.slice(0, 8).toUpperCase();
    return {
      ok: false,
      reason: 'EXISTING_PENDING_BOOKING',
      existingBookingCode: existingCode,
      message:
        `Ya tienes una reserva pendiente de pago activa (\`REF: ${existingCode}\`).\n` +
        `Envía tu comprobante por este chat para confirmarla, o escribe *ASESOR* si deseas cancelarla o modificarla.`,
    };
  }

  // Anti-overbooking básico contra reservas activas del mismo listing (sin índice compuesto)
  const activeStatuses = new Set([
    'CONFIRMED',
    'PENDING_PAYMENT',
    'AWAITING_VERIFICATION',
    'PENDING_VERIFICATION',
  ]);
  const activeSnap = await db
    .collection('bookings')
    .where('listingId', '==', params.listingId)
    .get();

  const hasConflict = activeSnap.docs.some((doc) => {
    const b = doc.data();
    if (!activeStatuses.has(String(b.status || ''))) {
      return false;
    }
    if (
      b.status === 'PENDING_PAYMENT' &&
      typeof b.paymentExpiresAt === 'string' &&
      b.paymentExpiresAt < nowIso
    ) {
      return false; // Reserva vencida no bloquea
    }
    const bStart = typeof b.startDate === 'string' ? b.startDate.slice(0, 10) : '';
    const bEnd = typeof b.endDate === 'string' ? b.endDate.slice(0, 10) : '';
    if (!bStart || !bEnd) return false;
    return datesOverlap(params.checkIn, params.checkOut, bStart, bEnd);
  });

  if (hasConflict) {
    return {
      ok: false,
      reason: 'DATES_UNAVAILABLE',
      message: 'Lo sentimos, esas fechas acaban de reservarse para esta propiedad.',
    };
  }

  const bookingCode = generateWhatsAppBookingCode();
  const phoneDigits = params.guestPhone.replace(/\D/g, '');
  const paymentExpiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

  const docRef = await db.collection('bookings').add({
    listingId: params.listingId,
    listingTitle: listing.title || 'Alojamiento VeneStay Lechería',
    ownerId: listing.ownerId || '',
    ownerName: listing.ownerName || 'Anfitrión VeneStay',
    ownerPhone: listing.ownerPhone || '',
    guestId: `wa_guest_${phoneDigits || 'unknown'}`,
    guestPhone: params.guestPhone,
    guestName: params.guestFullName,
    guestDocument: params.guestDocument,
    guestKycRaw: params.guestKycRaw,
    kycSource: 'WHATSAPP_MINI_KYC',
    source: 'WHATSAPP_BOT',
    bookingCode,
    startDate: params.checkIn,
    endDate: params.checkOut,
    nights,
    guests: capacityKeyToGuests(params.capacityKey),
    capacityKey: params.capacityKey || '1-2',
    agreedPercentage: 20,
    pricePerNight: breakdown.pricePerNight,
    totalAmount: breakdown.totalAmount,
    depositAmount: breakdown.deposit20,
    remainingAmount: breakdown.remaining80,
    paidAmount: 0,
    status: 'PENDING_PAYMENT',
    paymentExpiresAt,
    ocrAttempts: 0,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return {
    ok: true,
    bookingId: docRef.id,
    bookingCode,
    listingTitle: listing.title || 'Alojamiento VeneStay Lechería',
    breakdown,
    paymentExpiresAt,
  };
}
