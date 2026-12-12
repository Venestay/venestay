import { describe, expect, it, vi } from 'vitest';
import {
  calculateEscrowBreakdown,
  capacityKeyToGuests,
  datesOverlap,
  parseGuestMiniKyc,
  parseStayDates,
  type CustodyPaymentAccounts,
} from '../bookingFlow';
import { processWhatsAppMessage, type ProcessWhatsAppMessageDeps } from '../handler';
import { buildDeepLink } from '../services';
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
  it('mapea capacityKey a número entero de huéspedes para el Dashboard', () => {
    expect(capacityKeyToGuests('1-2')).toBe(2);
    expect(capacityKeyToGuests('3-4')).toBe(4);
    expect(capacityKeyToGuests('5-8')).toBe(8);
    expect(capacityKeyToGuests(undefined)).toBe(2);
  });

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
  it('avanza STEP_4 → STEP_GUEST_DATA (directo con resumen 20/80) → STEP_PAYMENT_GATEWAY', async () => {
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

    // Paso 1: En ficha, usuario elige "1" (Reservar Ahora) → va directo a STEP_GUEST_DATA con resumen 20/80
    const r1 = await processWhatsAppMessage(makeIncoming('1'), deps);
    expect(r1.nextStep).toBe('STEP_GUEST_DATA');
    expect(r1.textMessage).toContain('$240.00 USD');
    expect(r1.textMessage).toContain('$48.00 USD');
    expect(r1.textMessage).toContain('$192.00 USD');
    expect(r1.textMessage).toContain('Nombre Completo y Cédula');

    // Paso 2: En mini-KYC, usuario envía Nombre + Cédula en texto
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
    const payRows = r3.interactive?.listSections?.[0]?.rows.map((r) => r.id);
    expect(payRows).toContain('pay_pago_movil');
    expect(payRows).toContain('pay_zelle');

    // Paso 3: Usuario elige Pago Móvil -> recibe solo datos de Pago Móvil + instrucción captura/PDF
    const r4 = await processWhatsAppMessage(makeIncoming('pay_pago_movil'), deps);
    expect(r4.nextStep).toBe('STEP_PAYMENT_GATEWAY');
    expect(r4.textMessage).toContain('Banesco (0134)');
    expect(r4.textMessage).toContain('captura o PDF de tu comprobante');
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

  it('MAIN_MENU muestra fechas directo + asesor (sin Estado de Reserva) y bookingLookupMenu=true restaura 3 botones', async () => {
    const storeOff = createInMemorySessionStore({ currentStep: 'MAIN_MENU' });
    const resOff = await processWhatsAppMessage(makeIncoming('menu'), {
      getOrCreateSession: storeOff.getOrCreateSession,
      updateSessionStep: storeOff.updateSessionStep,
      now: () => FIXED_NOW,
    });
    expect(resOff.nextStep).toBe('MAIN_MENU');
    expect(resOff.textMessage).not.toContain('Estado de Mi Reserva');
    const mainRows = resOff.interactive?.listSections?.[0]?.rows.map((r) => r.id);
    expect(mainRows).toEqual([
      'date_weekend',
      'date_next_weekend',
      'date_exact_picker',
      'date_flexible',
      'btn_agent',
    ]);

    // Tocar "date_weekend" desde MAIN_MENU salta directo a STEP_2_CAPACITY (ahorra 1 paso)
    const resDates = await processWhatsAppMessage(makeIncoming('date_weekend'), {
      getOrCreateSession: storeOff.getOrCreateSession,
      updateSessionStep: storeOff.updateSessionStep,
      now: () => FIXED_NOW,
    });
    expect(resDates.nextStep).toBe('STEP_2_CAPACITY');

    // Con flag apagado, opción "5" en MAIN_MENU lleva a HUMAN_AGENT
    const storeAgent = createInMemorySessionStore({ currentStep: 'MAIN_MENU' });
    const resAgent = await processWhatsAppMessage(makeIncoming('5'), {
      getOrCreateSession: storeAgent.getOrCreateSession,
      updateSessionStep: storeAgent.updateSessionStep,
      now: () => FIXED_NOW,
    });
    expect(resAgent.nextStep).toBe('HUMAN_AGENT');

    // Con flag encendido, se restauran los 3 botones clásicos
    const storeOn = createInMemorySessionStore({ currentStep: 'MAIN_MENU' });
    const resOn = await processWhatsAppMessage(makeIncoming('menu'), {
      getOrCreateSession: storeOn.getOrCreateSession,
      updateSessionStep: storeOn.updateSessionStep,
      features: { bookingLookupMenu: true },
      now: () => FIXED_NOW,
    });
    expect(resOn.textMessage).toContain('Estado de Mi Reserva');
    expect(resOn.interactive?.buttons?.map((b) => b.id)).toEqual([
      'btn_availability',
      'btn_booking',
      'btn_agent',
    ]);
  });

  it('salto inteligente de STEP_3_PRICE: <=5 libres muestra ficha directo; >5 muestra filtro + price_all', async () => {
    const makeListing = (i: number) => ({
      id: `l_${i}`,
      slug: `apto-${i}`,
      title: `Apto Lechería ${i}`,
      description: 'Desc',
      pricePerNight: 60 + i * 10,
      city: 'Lechería',
      location: 'Playa Mansa',
      rating: 4.9,
      reviewsCount: 10,
      images: [`https://img.test/${i}.jpg`],
      amenities: ['WiFi'],
      maxGuests: 4,
      url: `https://venestay.com/listing/l_${i}`,
      isFallback: false,
    });

    // Caso A: 3 propiedades libres -> salta STEP_3_PRICE directo a STEP_4_RESULT_AND_URL
    const storeFew = createInMemorySessionStore({
      currentStep: 'STEP_2_CAPACITY',
      criteria: { dateRangeKey: 'flexible', dateLabel: 'Fechas flexibles' },
    });
    const resFew = await processWhatsAppMessage(makeIncoming('cap_3_4'), {
      getOrCreateSession: storeFew.getOrCreateSession,
      updateSessionStep: storeFew.updateSessionStep,
      searchAvailableListings: vi.fn(async () => [makeListing(1), makeListing(2), makeListing(3)]),
      now: () => FIXED_NOW,
    });
    expect(resFew.nextStep).toBe('STEP_4_RESULT_AND_URL');
    expect(resFew.textMessage).toContain('Apto Lechería 1');
    expect(resFew.interactive?.buttons?.some((b) => b.id === 'btn_next_option')).toBe(true);

    // Caso B: 8 propiedades libres (catálogo de 18) -> muestra STEP_3_PRICE con opción price_all
    const storeMany = createInMemorySessionStore({
      currentStep: 'STEP_2_CAPACITY',
      criteria: { dateRangeKey: 'flexible', dateLabel: 'Fechas flexibles' },
    });
    const resMany = await processWhatsAppMessage(makeIncoming('cap_3_4'), {
      getOrCreateSession: storeMany.getOrCreateSession,
      updateSessionStep: storeMany.updateSessionStep,
      searchAvailableListings: vi.fn(async () =>
        Array.from({ length: 8 }, (_, idx) => makeListing(idx + 1))
      ),
      now: () => FIXED_NOW,
    });
    expect(resMany.nextStep).toBe('STEP_3_PRICE');
    expect(resMany.interactive?.buttons?.some((b) => b.id === 'price_all')).toBe(true);
  });

  it('SPEC-VALIDATIONS-003: Mini-KYC estricto rechaza basura, limpia DNI, exige fechas exactas en flexible y controla >8 personas', async () => {
    // 1. Mini-KYC estricto por defecto
    const badText = parseGuestMiniKyc('hola cualquier cosa');
    expect(badText.valid).toBe(false);
    expect(badText.errorMessage).toContain('Falta tu *Cédula, DNI o Pasaporte*');

    const noLastName = parseGuestMiniKyc('Carlos V-18234567');
    expect(noLastName.valid).toBe(false);
    expect(noLastName.errorMessage).toContain('Nombre y Apellido');

    const withDni = parseGuestMiniKyc('Carlos Zabala DNI 95938416');
    expect(withDni.valid).toBe(true);
    expect(withDni.guestFullName).toBe('Carlos Zabala');
    expect(withDni.guestDocument).toBe('95938416');

    // 2. Anti-bucle tras 3 intentos fallidos en STEP_GUEST_DATA
    const storeKyc = createInMemorySessionStore({
      currentStep: 'STEP_GUEST_DATA',
      criteria: {
        customDates: { checkIn: '2026-12-10', checkOut: '2026-12-12' },
        nights: 2,
        matchedListingId: 'listing_001',
      },
    });
    const depsKyc: ProcessWhatsAppMessageDeps = {
      getOrCreateSession: storeKyc.getOrCreateSession,
      updateSessionStep: storeKyc.updateSessionStep,
      now: () => FIXED_NOW,
    };
    await processWhatsAppMessage(makeIncoming('cualquier cosa'), depsKyc);
    await processWhatsAppMessage(makeIncoming('otra cosa'), depsKyc);
    const thirdFail = await processWhatsAppMessage(makeIncoming('no entiendo'), depsKyc);
    expect(thirdFail.nextStep).toBe('STEP_GUEST_DATA');
    expect(thirdFail.textMessage).toContain('ASESOR');

    // 3. Fechas flexibles + Reservar Ahora -> exige fechas exactas (STEP_1_CHECKIN_MONTH)
    const storeFlex = createInMemorySessionStore({
      currentStep: 'STEP_4_RESULT_AND_URL',
      criteria: {
        dateRangeKey: 'flexible',
        matchedListingId: 'listing_001',
        listingSnapshot: {
          title: 'Apto Vista al Mar',
          priceUsd: 80,
          zone: 'Playa Mansa',
          url: 'https://venestay.com/listing/listing_001',
        },
      },
    });
    const resFlex = await processWhatsAppMessage(makeIncoming('btn_reserve_now'), {
      getOrCreateSession: storeFlex.getOrCreateSession,
      updateSessionStep: storeFlex.updateSessionStep,
      now: () => FIXED_NOW,
    });
    expect(resFlex.nextStep).toBe('STEP_1_CHECKIN_MONTH');
    expect(resFlex.textMessage).toContain('fechas exactas');

    // 4. Grupos > 8 personas
    const storeCap = createInMemorySessionStore({ currentStep: 'STEP_2_CAPACITY' });
    const resOver8 = await processWhatsAppMessage(makeIncoming('10 personas'), {
      getOrCreateSession: storeCap.getOrCreateSession,
      updateSessionStep: storeCap.updateSessionStep,
      now: () => FIXED_NOW,
    });
    expect(resOver8.nextStep).toBe('STEP_2_CAPACITY');
    expect(resOver8.textMessage).toContain('hasta *8 personas*');
  });

  it('SPEC-PAYMENT-SELECTOR-004: muestra solo métodos activos, calcula Bs a tasa USDT, soporta Binance y permite CAMBIAR', async () => {
    const accountsWithUsdt = {
      usdtRateBs: 52.5,
      pagoMovil: {
        enabled: true,
        bank: 'Banesco (0134)',
        phone: '0424-8680233',
        rif: 'V-18234567',
        holder: 'Rodrigo Venestay',
      },
      binance: {
        enabled: true,
        emailOrId: 'pagos@venestay.com',
        binanceId: '987654321',
        holder: 'VeneStay',
      },
      zelle: {
        enabled: false,
        email: 'zelle@venestay.com',
        holder: 'VeneStay',
      },
    };

    const store = createInMemorySessionStore({
      currentStep: 'STEP_PAYMENT_GATEWAY',
      criteria: {
        bookingCode: 'VEN-PAY01',
        guestFullName: 'Carlos Zabala',
        guestDocument: '95938416',
        bookingBreakdown: {
          totalAmount: 100,
          deposit20: 20,
          remaining80: 80,
          nights: 2,
          checkIn: '2026-12-10',
          checkOut: '2026-12-12',
        },
      },
    });
    const deps: ProcessWhatsAppMessageDeps = {
      getOrCreateSession: store.getOrCreateSession,
      updateSessionStep: store.updateSessionStep,
      getPaymentAccounts: async () => accountsWithUsdt,
      now: () => FIXED_NOW,
    };

    // 1. Elegir Pago Móvil -> calcula 20 * 52.5 = Bs. 1050.00
    const pm = await processWhatsAppMessage(makeIncoming('pay_pago_movil'), deps);
    expect(pm.nextStep).toBe('STEP_PAYMENT_GATEWAY');
    expect(pm.textMessage).toContain('Bs. 1050.00');
    expect(pm.textMessage).toContain('tasa USDT 52.50');
    expect(pm.textMessage).toContain('V-18234567');

    // 2. Escribir CAMBIAR -> vuelve a mostrar lista solo con métodos activos (sin Zelle)
    const changed = await processWhatsAppMessage(makeIncoming('CAMBIAR'), deps);
    const activeIds = changed.interactive?.listSections?.[0]?.rows.map((r) => r.id);
    expect(activeIds).toEqual(['pay_pago_movil', 'pay_binance', 'btn_agent']);

    // 3. Elegir Binance Pay -> muestra Email + Binance ID + 20.00 USDT
    const bn = await processWhatsAppMessage(makeIncoming('pay_binance'), deps);
    expect(bn.textMessage).toContain('20.00 USDT');
    expect(bn.textMessage).toContain('pagos@venestay.com');
    expect(bn.textMessage).toContain('987654321');
  });
});

describe('buildDeepLink (SPEC-LISTINGS-SLUG-WHATSAPP-003)', () => {
  it('usa el slug legible cuando está disponible preservando UTMs', () => {
    const url = buildDeepLink(
      'listing-1779549166840',
      'confortable-apartamento-con-vista-y-acceso-al-mar-en-lecheria',
      'cap_1_2',
      'price_60_100'
    );
    expect(url).toBe(
      'https://www.venestay.com/listing/confortable-apartamento-con-vista-y-acceso-al-mar-en-lecheria?utm_source=whatsapp&utm_medium=bot&utm_campaign=lecheria-bot&utm_content=cap_1_2-price_60_100'
    );
  });

  it('cae al listingId técnico cuando el slug viene vacío', () => {
    const url = buildDeepLink('listing-1779549166840', '', 'cap_3_4', 'price_all');
    expect(url).toBe(
      'https://www.venestay.com/listing/listing-1779549166840?utm_source=whatsapp&utm_medium=bot&utm_campaign=lecheria-bot&utm_content=cap_3_4-price_all'
    );
  });
});
