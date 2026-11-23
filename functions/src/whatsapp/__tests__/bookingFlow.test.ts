import { describe, expect, it, vi } from 'vitest';
import {
  calculateEscrowBreakdown,
  datesOverlap,
  parseGuestMiniKyc,
  parseStayDates,
  type CustodyPaymentAccounts,
} from '../bookingFlow';
import { processWhatsAppMessage, type ProcessWhatsAppMessageDeps } from '../handler';
import type { SanitizedIncomingMessage, WhatsAppSessionDoc, WhatsAppStep } from '../types';

const FIXED_NOW = new Date('2026-11-20T12:00:00Z'); // Viernes 20 Nov 2026

function createInMemorySessionStore(initial: Partial<WhatsAppSessionDoc> = {}) {
  const state: WhatsAppSessionDoc = {
    phoneNumber: '+584141234567',
    senderName: 'Carlos',
    currentStep: 'MAIN_MENU',
    city: 'Lechería',
    criteria: {},
    lastInteractionAt: {} as WhatsAppSessionDoc['lastInteractionAt'],
    expiresAt: {} as WhatsAppSessionDoc['expiresAt'],
    ...initial,
  };

  const getOrCreateSession: NonNullable<ProcessWhatsAppMessageDeps['getOrCreateSession']> = async () => ({
    session: state,
    isNewOrExpired: false,
  });

  const updateSessionStep: NonNullable<ProcessWhatsAppMessageDeps['updateSessionStep']> = async (
    _phone,
    nextStep: WhatsAppStep,
    criteriaUpdates
  ) => {
    state.currentStep = nextStep;
    if (criteriaUpdates === null) {
      state.criteria = {};
    } else if (criteriaUpdates) {
      state.criteria = { ...state.criteria, ...criteriaUpdates };
    }
  };

  return { state, getOrCreateSession, updateSessionStep };
}

function makeIncoming(body: string): SanitizedIncomingMessage {
  return {
    phoneNumber: '+584141234567',
    body,
    senderName: 'Carlos',
    messageSid: 'msg_test_1',
    accountSid: 'waha',
    rawPayload: {
      MessageSid: 'msg_test_1',
      AccountSid: 'waha',
      From: 'whatsapp:+584141234567',
      To: 'whatsapp:+584248680233',
      Body: body,
      ProfileName: 'Carlos',
    },
  };
}

const MOCK_ACCOUNTS: CustodyPaymentAccounts = {
  pagoMovil: {
    bank: 'Banesco (0134)',
    phone: '0424-8680233',
    rif: 'J-50000000-0',
    holder: 'VeneStay C.A.',
  },
  zelle: {
    email: 'pagos-custodia@venestay.com',
    holder: 'VeneStay LLC',
  },
};

describe('parseStayDates (CA-1)', () => {
  it('parsea fechas escritas DD/MM al DD/MM y formato ISO', () => {
    const res1 = parseStayDates('25/11 al 28/11', FIXED_NOW);
    expect(res1).not.toBeNull();
    expect(res1?.checkIn).toBe('2026-11-25');
    expect(res1?.checkOut).toBe('2026-11-28');
    expect(res1?.nights).toBe(3);

    const res2 = parseStayDates('2026-12-01 al 2026-12-05', FIXED_NOW);
    expect(res2).not.toBeNull();
    expect(res2?.checkIn).toBe('2026-12-01');
    expect(res2?.checkOut).toBe('2026-12-05');
    expect(res2?.nights).toBe(4);
  });

  it('convierte atajos rápidos 1, 2 y 3 en fechas reales concretas', () => {
    const weekend = parseStayDates('1', FIXED_NOW);
    expect(weekend?.nights).toBe(2);
    expect(weekend?.dateRangeKey).toBe('this_weekend');

    const nextWeek = parseStayDates('2', FIXED_NOW);
    expect(nextWeek?.nights).toBe(3);
    expect(nextWeek?.dateRangeKey).toBe('next_week');

    const nextMonth = parseStayDates('3', FIXED_NOW);
    expect(nextMonth?.nights).toBe(3);
    expect(nextMonth?.dateRangeKey).toBe('flexible');
  });

  it('rechaza rangos inválidos (checkOut <= checkIn) y textos sin fecha', () => {
    expect(parseStayDates('2026-11-28 al 2026-11-25', FIXED_NOW)).toBeNull();
    expect(parseStayDates('2026-11-25 al 2026-11-25', FIXED_NOW)).toBeNull();
    expect(parseStayDates('cualquier cosa', FIXED_NOW)).toBeNull();
  });
});

describe('calculateEscrowBreakdown & datesOverlap (CA-2)', () => {
  it('calcula exactamente 20/80 sin perder centavos', () => {
    const b1 = calculateEscrowBreakdown(80, 3);
    expect(b1).toEqual({
      pricePerNight: 80,
      nights: 3,
      totalAmount: 240,
      deposit20: 48,
      remaining80: 192,
    });

    const b2 = calculateEscrowBreakdown(73.33, 3);
    expect(Math.round((b2.deposit20 + b2.remaining80) * 100) / 100).toBe(b2.totalAmount);
  });

  it('detecta solapamiento de fechas correctamente (checkout el mismo día del checkin NO solapa)', () => {
    expect(datesOverlap('2026-11-25', '2026-11-28', '2026-11-27', '2026-11-30')).toBe(true);
    expect(datesOverlap('2026-11-25', '2026-11-28', '2026-11-28', '2026-11-30')).toBe(false);
  });
});

describe('parseGuestMiniKyc (CA-3)', () => {
  it('en modo pruebas (strictValidation=false) acepta texto libre y extrae nombre/documento', () => {
    const full = parseGuestMiniKyc('Carlos Rodriguez V-18234567', { strictValidation: false });
    expect(full.valid).toBe(true);
    expect(full.guestFullName).toBe('Carlos Rodriguez');
    expect(full.guestDocument).toBe('V-18234567');

    // En modo pruebas no rechaza si falta la cédula todavía
    const relaxed = parseGuestMiniKyc('Carlos', { strictValidation: false });
    expect(relaxed.valid).toBe(true);
    expect(relaxed.guestFullName).toBe('Carlos');
    expect(relaxed.guestDocument).toBe('PENDIENTE_PRUEBA');
  });

  it('en modo estricto (strictValidation=true) exige nombre completo y documento válido', () => {
    const missingDoc = parseGuestMiniKyc('Carlos Rodriguez', { strictValidation: true });
    expect(missingDoc.valid).toBe(false);

    const missingLastName = parseGuestMiniKyc('Carlos V-18234567', { strictValidation: true });
    expect(missingLastName.valid).toBe(false);

    const validStrict = parseGuestMiniKyc('Carlos Rodriguez V-18234567', { strictValidation: true });
    expect(validStrict.valid).toBe(true);
    expect(validStrict.guestFullName).toBe('Carlos Rodriguez');
    expect(validStrict.guestDocument).toBe('V-18234567');
  });
});

describe('Flujo E2E de Reserva In-Chat (CA-4 y CA-5)', () => {
  it('avanza STEP_4 → STEP_BOOKING_BREAKDOWN → STEP_GUEST_DATA → STEP_PAYMENT_GATEWAY', async () => {
    const store = createInMemorySessionStore({
      currentStep: 'STEP_4_RESULT_AND_URL',
      criteria: {
        customDates: { checkIn: '2026-11-25', checkOut: '2026-11-28' },
        nights: 3,
        capacityKey: '3-4',
        matchedListingId: 'listing_001',
        listingSnapshot: {
          title: 'Apto Vista al Mar Lechería',
          priceUsd: 80,
          zone: 'Playa Mansa',
          url: 'https://www.venestay.com/listing/listing_001',
        },
      },
    });

    const createBooking = vi.fn().mockResolvedValue({
      ok: true,
      bookingId: 'bk_wa_001',
      bookingCode: 'VEN-ABC123',
      listingTitle: 'Apto Vista al Mar Lechería',
      breakdown: calculateEscrowBreakdown(80, 3),
      paymentExpiresAt: '2026-11-20T14:00:00.000Z',
    });

    const deps: ProcessWhatsAppMessageDeps = {
      getOrCreateSession: store.getOrCreateSession,
      updateSessionStep: store.updateSessionStep,
      createBooking,
      getPaymentAccounts: async () => MOCK_ACCOUNTS,
      features: { kycStrictValidation: false },
      now: () => FIXED_NOW,
    };

    // Paso 1: En ficha, usuario elige "1" (Reservar Ahora)
    const r1 = await processWhatsAppMessage(makeIncoming('1'), deps);
    expect(r1.nextStep).toBe('STEP_BOOKING_BREAKDOWN');
    expect(r1.textMessage).toContain('$240.00 USD');
    expect(r1.textMessage).toContain('$48.00 USD');
    expect(r1.textMessage).toContain('$192.00 USD');

    // Paso 2: En cotización, usuario confirma "1" (Continuar a Identificación)
    const r2 = await processWhatsAppMessage(makeIncoming('1'), deps);
    expect(r2.nextStep).toBe('STEP_GUEST_DATA');
    expect(r2.textMessage).toContain('Nombre Completo y Cédula');

    // Paso 3: En mini-KYC, usuario envía Nombre + Cédula en texto
    const r3 = await processWhatsAppMessage(makeIncoming('Carlos Rodriguez V-18234567'), deps);
    expect(r3.nextStep).toBe('STEP_PAYMENT_GATEWAY');
    expect(createBooking).toHaveBeenCalledWith(
      expect.objectContaining({
        listingId: 'listing_001',
        guestPhone: '+584141234567',
        guestFullName: 'Carlos Rodriguez',
        guestDocument: 'V-18234567',
        checkIn: '2026-11-25',
        checkOut: '2026-11-28',
        nights: 3,
      })
    );
    expect(r3.textMessage).toContain('REF: VEN-ABC123');
    expect(r3.textMessage).toContain('$48.00 USD');
    expect(r3.textMessage).toContain('Banesco (0134)');
    expect(r3.textMessage).toContain('foto o captura de tu comprobante');
  });

  it('si las fechas chocan (DATES_UNAVAILABLE), informa y regresa a STEP_1_DATES sin romper el flujo', async () => {
    const store = createInMemorySessionStore({
      currentStep: 'STEP_GUEST_DATA',
      criteria: {
        customDates: { checkIn: '2026-11-25', checkOut: '2026-11-28' },
        nights: 3,
        matchedListingId: 'listing_001',
      },
    });

    const createBooking = vi.fn().mockResolvedValue({
      ok: false,
      reason: 'DATES_UNAVAILABLE',
      message: 'Lo sentimos, esas fechas acaban de reservarse para esta propiedad.',
    });

    const res = await processWhatsAppMessage(makeIncoming('Carlos Rodriguez V-18234567'), {
      getOrCreateSession: store.getOrCreateSession,
      updateSessionStep: store.updateSessionStep,
      createBooking,
      getPaymentAccounts: async () => MOCK_ACCOUNTS,
      features: { kycStrictValidation: false },
      now: () => FIXED_NOW,
    });

    expect(res.nextStep).toBe('STEP_1_DATES');
    expect(res.textMessage).toContain('acaban de reservarse');
    expect(store.state.currentStep).toBe('STEP_1_DATES');
  });
});
