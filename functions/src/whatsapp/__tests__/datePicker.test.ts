import { describe, expect, it } from 'vitest';
import {
  buildDaysInteractive,
  buildMonthsInteractive,
  buildNightsInteractive,
  buildWeeksInteractive,
  computeWeekendRange,
  hasDateOverlap,
  isBlockedDateInRange,
  parseFreeTextDateRange,
} from '../datePicker';

// Fecha fija de referencia: Jueves 19 de noviembre de 2026 (16:00 UTC = 12:00 VET)
const NOW = new Date('2026-11-19T16:00:00Z');

describe('WhatsApp DatePicker & Disponibilidad Real', () => {
  it('CA-1: genera 6 meses, semanas, días y noches tocables sin escribir', () => {
    const months = buildMonthsInteractive(NOW);
    const monthRows = months.listSections?.[0]?.rows ?? [];
    expect(monthRows).toHaveLength(6);
    expect(monthRows[0].id).toBe('month_2026-11');
    expect(monthRows[1].id).toBe('month_2026-12');

    // Noviembre desde el 19 tiene 12 días restantes -> muestra semanas
    const novWeeks = buildWeeksInteractive('2026-11', NOW);
    expect(novWeeks?.skipToDaysStartIso).toBeUndefined();
    const weekRows = novWeeks?.interactive.listSections?.[0]?.rows ?? [];
    expect(weekRows[0].id).toBe('week_2026-11-19');
    expect(weekRows[1].id).toBe('week_2026-11-26');

    // Si quedan <= 7 días en el mes (ej. 26 nov), salta directo a días
    const lateNov = buildWeeksInteractive('2026-11', new Date('2026-11-26T16:00:00Z'));
    expect(lateNov?.skipToDaysStartIso).toBe('2026-11-26');

    // Días desde 2026-11-26 -> 5 días hasta el 30 nov
    const days = buildDaysInteractive('2026-11-26');
    const dayRows = days.listSections?.[0]?.rows ?? [];
    expect(dayRows).toHaveLength(5);
    expect(dayRows[0].id).toBe('day_2026-11-26');
    expect(dayRows[4].id).toBe('day_2026-11-30');

    // Noches desde 2026-11-20 -> 1 a 7 noches con día de salida exacto
    const nights = buildNightsInteractive('2026-11-20');
    const nightRows = nights.listSections?.[0]?.rows ?? [];
    expect(nightRows).toHaveLength(7);
    expect(nightRows[1].id).toBe('nights_2');
    expect(nightRows[1].description).toContain('Dom 22 nov');
  });

  it('calcula fines de semana reales dinámicamente', () => {
    const thisWk = computeWeekendRange('this_weekend', NOW);
    expect(thisWk.checkIn).toBe('2026-11-20');
    expect(thisWk.checkOut).toBe('2026-11-22');
    expect(thisWk.nights).toBe(2);

    const nextWk = computeWeekendRange('next_weekend', NOW);
    expect(nextWk.checkIn).toBe('2026-11-27');
    expect(nextWk.checkOut).toBe('2026-11-29');
  });

  it('CA-2: parser libre reconoce texto natural en español y rechaza fechas inválidas/pasadas', () => {
    const r1 = parseFreeTextDateRange('15 al 18 de diciembre', NOW);
    expect(r1?.checkIn).toBe('2026-12-15');
    expect(r1?.checkOut).toBe('2026-12-18');
    expect(r1?.nights).toBe(3);

    const r2 = parseFreeTextDateRange('del 20/12 al 23/12', NOW);
    expect(r2?.checkIn).toBe('2026-12-20');
    expect(r2?.checkOut).toBe('2026-12-23');
    expect(r2?.nights).toBe(3);

    const r3 = parseFreeTextDateRange('28 nov al 2 dic', NOW);
    expect(r3?.checkIn).toBe('2026-11-28');
    expect(r3?.checkOut).toBe('2026-12-02');
    expect(r3?.nights).toBe(4);

    // Cruce de año sin año explícito: 30 dic al 2 ene
    const r4 = parseFreeTextDateRange('30 dic al 2 ene', NOW);
    expect(r4?.checkIn).toBe('2026-12-30');
    expect(r4?.checkOut).toBe('2027-01-02');
    expect(r4?.nights).toBe(3);

    // Fecha explícitamente en el pasado -> rechazada
    expect(parseFreeTextDateRange('10/11/2025 al 12/11/2025', NOW)).toBeNull();
    // Texto sin fechas -> null
    expect(parseFreeTextDateRange('hola quiero info', NOW)).toBeNull();
  });

  it('CA-3: regla hotelera [checkIn, checkOut) detecta solapamientos y permite mismo día de check-out/check-in', () => {
    // Solapamiento parcial
    expect(hasDateOverlap('2026-12-15', '2026-12-18', '2026-12-17', '2026-12-20')).toBe(true);
    // Solapamiento contenido
    expect(hasDateOverlap('2026-12-15', '2026-12-20', '2026-12-16', '2026-12-18')).toBe(true);
    // Check-in el mismo día de un check-out -> PERMITIDO (sin solapamiento)
    expect(hasDateOverlap('2026-12-18', '2026-12-20', '2026-12-15', '2026-12-18')).toBe(false);
    expect(hasDateOverlap('2026-12-15', '2026-12-18', '2026-12-18', '2026-12-20')).toBe(false);

    // blockedDates: día de check-out NO bloquea la estadía
    expect(isBlockedDateInRange('2026-12-15', '2026-12-15', '2026-12-18')).toBe(true);
    expect(isBlockedDateInRange('2026-12-17', '2026-12-15', '2026-12-18')).toBe(true);
    expect(isBlockedDateInRange('2026-12-18', '2026-12-15', '2026-12-18')).toBe(false);
  });
});
