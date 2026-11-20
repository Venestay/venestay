/**
 * Motor puro de selección de fechas exactas (tocable vía sendList + parser flexible en español)
 * y verificación de solapamiento hotelero [checkIn, checkOut).
 * SPEC-WHATSAPP-EXACT-DATES-002
 */

import type { BotInteractiveConfig } from './types';

export interface ExactDateSelection {
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  nights: number;
  label: string; // ej. "Vie 20 nov al Dom 22 nov (2 noches)"
}

const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

const MONTHS_FULL = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

const MONTH_NAME_MAP: Record<string, number> = {
  ene: 1,
  enero: 1,
  feb: 2,
  febrero: 2,
  mar: 3,
  marzo: 3,
  abr: 4,
  abril: 4,
  may: 5,
  mayo: 5,
  jun: 6,
  junio: 6,
  jul: 7,
  julio: 7,
  ago: 8,
  agosto: 8,
  sep: 9,
  sept: 9,
  septiembre: 9,
  set: 9,
  setiembre: 9,
  oct: 10,
  octubre: 10,
  nov: 11,
  noviembre: 11,
  dic: 12,
  diciembre: 12,
};

/** Formatea una fecha UTC a YYYY-MM-DD. */
export function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Construye Date UTC a medianoche desde YYYY-MM-DD (o null si es inválida). */
export function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

/** Obtiene la fecha de hoy en horario Venezuela (UTC-4) como Date UTC a medianoche. */
export function getTodayVenezuelaUtc(now: Date = new Date()): Date {
  const vetMs = now.getTime() - 4 * 60 * 60 * 1000;
  const vet = new Date(vetMs);
  return new Date(Date.UTC(vet.getUTCFullYear(), vet.getUTCMonth(), vet.getUTCDate()));
}

export function addDaysUtc(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function diffNights(checkInIso: string, checkOutIso: string): number {
  const a = parseIsoDate(checkInIso);
  const b = parseIsoDate(checkOutIso);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
}

export function formatShortDateEs(iso: string): string {
  const d = parseIsoDate(iso);
  if (!d) return iso;
  const wd = WEEKDAYS_SHORT[d.getUTCDay()];
  const day = d.getUTCDate();
  const mon = MONTHS_SHORT[d.getUTCMonth()];
  return `${wd} ${day} ${mon}`;
}

export function formatDateRangeLabel(checkIn: string, checkOut: string): string {
  const nights = Math.max(1, diffNights(checkIn, checkOut));
  const nightsWord = nights === 1 ? '1 noche' : `${nights} noches`;
  return `${formatShortDateEs(checkIn)} al ${formatShortDateEs(checkOut)} (${nightsWord})`;
}

/**
 * Regla hotelera estándar [checkIn, checkOut):
 * Dos estadías se solapan si startA < endB && endA > startB.
 * Permite check-in el mismo día en que otro huésped hace check-out.
 */
export function hasDateOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = parseIsoDate(startA);
  const a2 = parseIsoDate(endA);
  const b1 = parseIsoDate(startB);
  const b2 = parseIsoDate(endB);
  if (!a1 || !a2 || !b1 || !b2) return false;
  return a1.getTime() < b2.getTime() && a2.getTime() > b1.getTime();
}

/** Verifica si una fecha bloqueada puntual (YYYY-MM-DD) cae dentro de [checkIn, checkOut). */
export function isBlockedDateInRange(
  blockedDateIso: string,
  checkInIso: string,
  checkOutIso: string
): boolean {
  const normalized = blockedDateIso.slice(0, 10);
  const b = parseIsoDate(normalized);
  const start = parseIsoDate(checkInIso);
  const end = parseIsoDate(checkOutIso);
  if (!b || !start || !end) return false;
  return b.getTime() >= start.getTime() && b.getTime() < end.getTime();
}

/** Calcula los rangos reales de "Este fin de semana" y "Próximo fin de semana" (Vie -> Dom, 2 noches). */
export function computeWeekendRange(
  which: 'this_weekend' | 'next_weekend',
  now: Date = new Date()
): ExactDateSelection {
  const today = getTodayVenezuelaUtc(now);
  const dow = today.getUTCDay(); // 0=Dom, 5=Vie, 6=Sáb
  let daysUntilFriday = (5 - dow + 7) % 7;
  // Si ya es sábado (6) o domingo (0), "este fin de semana" apunta al viernes próximo
  if (dow === 6 || dow === 0) {
    daysUntilFriday = (5 - dow + 7) % 7;
  }
  const offset = which === 'next_weekend' ? daysUntilFriday + 7 : daysUntilFriday;
  const checkInDate = addDaysUtc(today, offset);
  const checkOutDate = addDaysUtc(checkInDate, 2);
  const checkIn = toIsoDate(checkInDate);
  const checkOut = toIsoDate(checkOutDate);
  return {
    checkIn,
    checkOut,
    nights: 2,
    label: formatDateRangeLabel(checkIn, checkOut),
  };
}

/** Lista tocable de los próximos 6 meses (Paso 1A). */
export function buildMonthsInteractive(now: Date = new Date()): BotInteractiveConfig {
  const today = getTodayVenezuelaUtc(now);
  const rows: Array<{ id: string; title: string; description?: string }> = [];

  for (let i = 0; i < 6; i++) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + i, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = `${MONTHS_FULL[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    rows.push({
      id: `month_${ym}`,
      title: `📅 ${label}`,
      description: i === 0 ? 'Mes actual' : `Llegada en ${MONTHS_FULL[d.getUTCMonth()].toLowerCase()}`,
    });
  }

  return {
    interactiveType: 'list-picker',
    listSections: [{ title: 'Mes de llegada', rows }],
  };
}

/**
 * Calcula las semanas restantes dentro de un mes (YYYY-MM).
 * Si quedan <= 7 días disponibles en ese mes, retorna null para saltar directo a selección de día.
 */
export function buildWeeksInteractive(
  yearMonth: string,
  now: Date = new Date()
): { interactive: BotInteractiveConfig; skipToDaysStartIso?: string } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!m) return null;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const today = getTodayVenezuelaUtc(now);

  const firstOfMonth = new Date(Date.UTC(year, monthIdx, 1));
  const lastOfMonth = new Date(Date.UTC(year, monthIdx + 1, 0));
  const startDate = firstOfMonth.getTime() < today.getTime() ? today : firstOfMonth;
  if (startDate.getTime() > lastOfMonth.getTime()) return null;

  const remainingDays =
    Math.round((lastOfMonth.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;

  if (remainingDays <= 7) {
    return {
      interactive: buildDaysInteractive(toIsoDate(startDate), toIsoDate(lastOfMonth)),
      skipToDaysStartIso: toIsoDate(startDate),
    };
  }

  const rows: Array<{ id: string; title: string; description?: string }> = [];
  let cursor = startDate;
  while (cursor.getTime() <= lastOfMonth.getTime()) {
    const endCandidate = addDaysUtc(cursor, 6);
    const weekEnd =
      endCandidate.getTime() > lastOfMonth.getTime() ? lastOfMonth : endCandidate;
    const startIso = toIsoDate(cursor);
    const monShort = MONTHS_SHORT[monthIdx];
    rows.push({
      id: `week_${startIso}`,
      title: `📆 Del ${cursor.getUTCDate()} al ${weekEnd.getUTCDate()} ${monShort}`,
      description: `${formatShortDateEs(startIso)} → ${formatShortDateEs(toIsoDate(weekEnd))}`,
    });
    cursor = addDaysUtc(weekEnd, 1);
  }

  return {
    interactive: {
      interactiveType: 'list-picker',
      listSections: [{ title: `Semanas de ${MONTHS_FULL[monthIdx]}`, rows }],
    },
  };
}

/** Lista tocable de días exactos (hasta 7 días desde startIso sin pasar maxIso). */
export function buildDaysInteractive(startIso: string, maxIso?: string): BotInteractiveConfig {
  const start = parseIsoDate(startIso);
  const rows: Array<{ id: string; title: string; description?: string }> = [];

  if (start) {
    const endOfMonth = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
    const cap = maxIso ? parseIsoDate(maxIso) ?? endOfMonth : endOfMonth;
    for (let i = 0; i < 7; i++) {
      const d = addDaysUtc(start, i);
      if (d.getTime() > cap.getTime()) break;
      const iso = toIsoDate(d);
      const isWeekend = d.getUTCDay() === 5 || d.getUTCDay() === 6;
      rows.push({
        id: `day_${iso}`,
        title: `📅 ${formatShortDateEs(iso)}`,
        description: isWeekend ? 'Fin de semana' : 'Día de semana',
      });
    }
  }

  return {
    interactiveType: 'list-picker',
    listSections: [{ title: 'Día de llegada (Check-in)', rows }],
  };
}

/** Lista tocable de cantidad de noches (1 a 7 noches) mostrando el día de salida exacto. */
export function buildNightsInteractive(checkInIso: string): BotInteractiveConfig {
  const checkIn = parseIsoDate(checkInIso);
  const rows: Array<{ id: string; title: string; description?: string }> = [];

  if (checkIn) {
    for (let n = 1; n <= 7; n++) {
      const checkOutIso = toIsoDate(addDaysUtc(checkIn, n));
      rows.push({
        id: `nights_${n}`,
        title: n === 1 ? '🌙 1 noche' : `🌙 ${n} noches`,
        description: `Salida: ${formatShortDateEs(checkOutIso)}`,
      });
    }
  }

  return {
    interactiveType: 'list-picker',
    listSections: [{ title: 'Cantidad de noches', rows }],
  };
}

/**
 * Parser flexible de rangos de fechas en texto natural en español.
 * Soporta:
 * - "15/12 al 18/12", "15-12 a 18-12", "15/12/2026 al 18/12/2026"
 * - "15 al 18 de diciembre", "del 15 al 18 dic", "28 nov al 2 dic"
 */
export function parseFreeTextDateRange(
  input: string,
  now: Date = new Date()
): ExactDateSelection | null {
  const clean = input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const today = getTodayVenezuelaUtc(now);
  const currentYear = today.getUTCFullYear();

  const resolveDate = (day: number, month: number, explicitYear?: number): Date | null => {
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    let year = explicitYear ?? currentYear;
    if (year < 100) year += 2000;
    let candidate = parseIsoDate(
      `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    );
    if (!candidate) return null;
    if (!explicitYear && candidate.getTime() < today.getTime()) {
      candidate = parseIsoDate(
        `${year + 1}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      );
    }
    return candidate;
  };

  let startDate: Date | null = null;
  let endDate: Date | null = null;

  // Caso 1: DD/MM(/YYYY)? (al|a|-) DD/MM(/YYYY)?
  const slashMatch = clean.match(
    /(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\s*(?:al|a|hasta|-)\s*(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?/
  );
  if (slashMatch) {
    startDate = resolveDate(
      Number(slashMatch[1]),
      Number(slashMatch[2]),
      slashMatch[3] ? Number(slashMatch[3]) : undefined
    );
    endDate = resolveDate(
      Number(slashMatch[4]),
      Number(slashMatch[5]),
      slashMatch[6] ? Number(slashMatch[6]) : undefined
    );
  }

  // Caso 2: "28 nov al 2 dic" o "28 de noviembre al 2 de diciembre"
  if (!startDate || !endDate) {
    const twoMonthsMatch = clean.match(
      /(\d{1,2})\s*(?:de\s+)?([a-z]{3,10})\s*(?:al|a|hasta|-)\s*(\d{1,2})\s*(?:de\s+)?([a-z]{3,10})/
    );
    if (twoMonthsMatch) {
      const m1 = MONTH_NAME_MAP[twoMonthsMatch[2]];
      const m2 = MONTH_NAME_MAP[twoMonthsMatch[4]];
      if (m1 && m2) {
        startDate = resolveDate(Number(twoMonthsMatch[1]), m1);
        endDate = resolveDate(Number(twoMonthsMatch[3]), m2);
      }
    }
  }

  // Caso 3: "15 al 18 de diciembre" / "del 15 al 18 dic"
  if (!startDate || !endDate) {
    const sameMonthMatch = clean.match(
      /(\d{1,2})\s*(?:al|a|hasta|-)\s*(\d{1,2})\s*(?:de\s+)?([a-z]{3,10})/
    );
    if (sameMonthMatch) {
      const m = MONTH_NAME_MAP[sameMonthMatch[3]];
      if (m) {
        startDate = resolveDate(Number(sameMonthMatch[1]), m);
        endDate = resolveDate(Number(sameMonthMatch[2]), m);
      }
    }
  }

  if (!startDate || !endDate) return null;
  if (startDate.getTime() < today.getTime()) return null;

  // Si endDate cayó antes de startDate por cambio de año sin año explícito, ajustar +1 año
  if (endDate.getTime() <= startDate.getTime()) {
    const nextYearEnd = parseIsoDate(
      `${startDate.getUTCFullYear() + 1}-${String(endDate.getUTCMonth() + 1).padStart(2, '0')}-${String(endDate.getUTCDate()).padStart(2, '0')}`
    );
    if (nextYearEnd && nextYearEnd.getTime() > startDate.getTime()) {
      const span = Math.round(
        (nextYearEnd.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)
      );
      if (span <= 60) {
        endDate = nextYearEnd;
      } else {
        return null;
      }
    } else {
      return null;
    }
  }

  const checkIn = toIsoDate(startDate);
  const checkOut = toIsoDate(endDate);
  const nights = diffNights(checkIn, checkOut);
  if (nights < 1 || nights > 60) return null;

  return {
    checkIn,
    checkOut,
    nights,
    label: formatDateRangeLabel(checkIn, checkOut),
  };
}
