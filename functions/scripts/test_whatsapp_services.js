const assert = require('assert');

// Mock Firestore data store
const mockStore = new Map();
const mockListings = [
  {
    id: 'lec-101',
    slug: 'apartamento-mansion-lecheria',
    title: 'Apartamento Minimalista en Casco Central',
    city: 'Lechería',
    sector: 'Casco Central / Playa Mansa',
    status: 'active',
    maxGuests: 2,
    pricePerNight: 50,
    rating: 4.95,
    reviewsCount: 28,
    images: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'],
    amenities: ['Planta Eléctrica 100%', 'Pozo de Agua Profundo', 'Internet Fibra Óptica 300Mbps', 'Aire Acondicionado Central']
  },
  {
    id: 'lec-201',
    slug: 'villa-puerto-bahia-lecheria',
    title: 'Villa Familiar en Puerto Bahía',
    city: 'Lechería',
    sector: 'Puerto Bahía / Morro I',
    status: 'active',
    maxGuests: 4,
    pricePerNight: 85,
    rating: 4.98,
    reviewsCount: 34,
    images: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800'],
    amenities: ['Generador Eléctrico Total', 'Tanque de Agua 5000L', 'WiFi Starlink', 'Piscina']
  }
];

const mockBookings = [
  {
    id: 'VEN-9080',
    bookingCode: 'VEN-9080',
    guestPhone: '+584141112233',
    status: 'CONFIRMED',
    listingTitle: 'Villa Familiar en Puerto Bahía',
    startDate: '2026-09-01',
    endDate: '2026-09-05',
    ownerName: 'Alejandro Morales',
    ownerPhone: '+584149876543',
    locationUrl: 'https://maps.google.com/?q=Puerto+Bahia+Lecheria',
    totalAmount: 340,
    paidAmount: 68,
    remainingAmount: 272
  }
];

// Mock Firestore Implementation
const mockFirestore = {
  collection(colName) {
    if (colName === 'listings') {
      return {
        async get() {
          return {
            empty: mockListings.length === 0,
            docs: mockListings.map(item => ({
              id: item.id,
              data: () => ({ ...item })
            }))
          };
        },
        where(field, op, value) {
          return {
            where(field2, op2, value2) {
              return {
                async get() {
                  const filtered = mockListings.filter(item => item[field] === value && item[field2] === value2);
                  return {
                    empty: filtered.length === 0,
                    docs: filtered.map(item => ({
                      id: item.id,
                      data: () => ({ ...item })
                    }))
                  };
                }
              };
            }
          };
        }
      };
    }

    if (colName === 'bookings') {
      return {
        where(field, op, value) {
          return {
            async get() {
              const filtered = mockBookings.filter(item => item[field] === value);
              return {
                empty: filtered.length === 0,
                docs: filtered.map(item => ({
                  id: item.id,
                  data: () => ({ ...item })
                }))
              };
            }
          };
        }
      };
    }

    // whatsapp_sessions collection
    return {
      doc(docId) {
        return {
          async get() {
            const key = `${colName}/${docId}`;
            const data = mockStore.get(key);
            return {
              exists: !!data,
              data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined)
            };
          },
          async set(data) {
            const key = `${colName}/${docId}`;
            mockStore.set(key, JSON.parse(JSON.stringify(data)));
          },
          async update(updates) {
            const key = `${colName}/${docId}`;
            const existing = mockStore.get(key) || {};
            const merged = { ...existing };
            for (const [k, v] of Object.entries(updates)) {
              if (k.startsWith('criteria.')) {
                const subKey = k.replace('criteria.', '');
                merged.criteria = merged.criteria || {};
                merged.criteria[subKey] = v;
              } else {
                merged[k] = v;
              }
            }
            mockStore.set(key, merged);
          }
        };
      }
    };
  }
};

const dbConfig = require('../lib/config/db');
Object.defineProperty(dbConfig, 'db', {
  value: mockFirestore,
  writable: true
});

const { searchListingsService, lookupBookingByPhoneService, buildDeepLink } = require('../lib/whatsapp/services');
const { formatAmenityBadges, buildListingCardResponse, buildBookingCardResponse } = require('../lib/whatsapp/messages');
const { processWhatsAppMessage } = require('../lib/whatsapp/handler');

async function runServicesTests() {
  console.log('🧪 Iniciando Verificación de QA Gate: SPEC-WHATSAPP-BOT-F3-001\n');

  // Test 1: Query exacta de listings en Lechería y Deep Link UTM (CA-1, CA-3)
  {
    console.log('▶ Test 1: Búsqueda exacta de listings y generación de Deep Link UTM (CA-1, CA-3)');
    const result = await searchListingsService('1-2', 'price_1_eco');

    assert.ok(result, 'Debe retornar un listing coincidente');
    assert.strictEqual(result.id, 'lec-101', 'Debe coincidir con lec-101');
    assert.strictEqual(result.pricePerNight, 50, 'El precio debe ser 50');
    assert.strictEqual(result.isFallback, false, 'No debe ser fallback');
    
    // Validar parámetros UTM requeridos
    assert.ok(result.url.includes('utm_source=whatsapp'), 'Debe incluir utm_source');
    assert.ok(result.url.includes('utm_medium=bot'), 'Debe incluir utm_medium');
    assert.ok(result.url.includes('utm_campaign=lecheria-bot'), 'Debe incluir utm_campaign');
    assert.ok(result.url.includes('utm_content=1-2-price_1_eco'), 'Debe incluir utm_content con segmento');
    console.log('  ✅ PASS: Query exacta en Lechería exitosa y URL con UTM generada correctamente\n');
  }

  // Test 2: Tarjeta Enriquecida con Badges y Media URL (CA-2)
  {
    console.log('▶ Test 2: Construcción de Ficha con Badges de Infraestructura (CA-2)');
    const result = await searchListingsService('1-2', 'price_1_eco');
    const card = buildListingCardResponse(result);

    assert.ok(card.mediaUrl, 'Debe incluir mediaUrl de la foto de portada');
    assert.ok(card.textMessage.includes('Planta Eléctrica 100%'), 'Debe incluir badge de planta eléctrica');
    assert.ok(card.textMessage.includes('Pozo de Agua Profundo'), 'Debe incluir badge de pozo de agua');
    assert.ok(card.textMessage.includes('Fibra Óptica'), 'Debe incluir badge de fibra óptica');
    assert.ok(card.textMessage.includes('$50 USD'), 'Debe reflejar precio en USD');
    assert.ok(card.textMessage.includes('anticipo del 20%') || card.textMessage.includes('20% de anticipo'), 'Debe detallar el protocolo de reserva 20/80');
    console.log('  ✅ PASS: Ficha enriquecida con badges de servicios venezolanos generada\n');
  }

  // Test 3: Fallback Inteligente cuando no hay rango exacto (CA-4)
  {
    console.log('▶ Test 3: Fallback Inteligente ante rango sin coincidencia directa (CA-4)');
    // Consultar rango de lujo (100-130) para 1-2 personas (no existe exacto en mock, debe entregar la mejor opción)
    const result = await searchListingsService('1-2', 'price_2_lux');

    assert.ok(result, 'Debe retornar alternativa');
    assert.strictEqual(result.isFallback, true, 'Debe marcarse como fallback');
    assert.ok(result.url.includes('utm_content=1-2-price_2_lux'), 'URL mantiene el contexto del usuario');
    console.log('  ✅ PASS: Fallback inteligente entrega opción disponible sin romper el flujo\n');
  }

  // Test 4: Lookup de Reservas Seguro para Huésped Autorizado (CA-5, CA-6)
  {
    console.log('▶ Test 4: Consulta de Reserva con Número Autorizado (CA-5, CA-6)');
    const booking = await lookupBookingByPhoneService('+584141112233', 'VEN-9080');

    assert.strictEqual(booking.found, true, 'Debe encontrar la reserva para el número del huésped');
    assert.strictEqual(booking.displayCode, 'REF: VEN-9080');
    assert.strictEqual(booking.status, 'CONFIRMED');
    assert.strictEqual(booking.hostName, 'Alejandro Morales');
    assert.ok(booking.paidAmount === 68, 'Debe calcular 20% de anticipo');

    const card = buildBookingCardResponse(booking);
    assert.ok(card.textMessage.includes('*Confirmada* (Anticipo 20% en Custodia Segura)'));
    assert.ok(card.textMessage.includes('Alejandro Morales'));
    console.log('  ✅ PASS: Reserva confirmada entregada de forma segura al número coincidente\n');
  }

  // Test 5: Lookup de Reservas Rechazado para Número NO Autorizado (CA-5, CA-6)
  {
    console.log('▶ Test 5: Rechazo de Consulta de Reserva para Número No Coincidente (Seguridad P0)');
    // Intentar consultar la reserva VEN-9080 desde otro número de teléfono
    const attackerPhone = '+584149990000';
    const booking = await lookupBookingByPhoneService(attackerPhone, 'VEN-9080');

    assert.strictEqual(booking.found, false, 'NO debe encontrar reserva para número no autorizado');
    const card = buildBookingCardResponse(booking);
    assert.ok(card.textMessage.includes('No se encontró ninguna reserva'), 'No debe filtrar datos sensibles');
    console.log('  ✅ PASS: Protección de identidad estricta: reservas ajenas no son accesibles\n');
  }

  // Test 6: Flujo Conversacional Completo End-to-End en Handler (CA-1 a CA-7)
  {
    console.log('▶ Test 6: Flujo Conversacional Completo E2E (Fechas -> Capacidad 1-2 -> Precio Casco -> Ficha con Foto y UTM)');
    const userPhone = '+584123334455';
    mockStore.clear();

    // 1. Iniciar chat
    let res = await processWhatsAppMessage({
      phoneNumber: userPhone,
      body: 'hola',
      senderName: 'Gabriel',
      messageSid: 'SM_E2E_1',
      accountSid: 'AC_E2E',
      rawPayload: {}
    });
    assert.strictEqual(res.nextStep, 'MAIN_MENU');

    // 2. Elegir opción 1 (Disponibilidad)
    res = await processWhatsAppMessage({
      phoneNumber: userPhone,
      body: '1',
      senderName: 'Gabriel',
      messageSid: 'SM_E2E_2',
      accountSid: 'AC_E2E',
      rawPayload: {}
    });
    assert.strictEqual(res.nextStep, 'STEP_1_DATES');

    // 3. Elegir fechas (Este fin de semana)
    res = await processWhatsAppMessage({
      phoneNumber: userPhone,
      body: '1',
      senderName: 'Gabriel',
      messageSid: 'SM_E2E_3',
      accountSid: 'AC_E2E',
      rawPayload: {}
    });
    assert.strictEqual(res.nextStep, 'STEP_2_CAPACITY');

    // 4. Elegir capacidad 1-2 personas
    res = await processWhatsAppMessage({
      phoneNumber: userPhone,
      body: '1',
      senderName: 'Gabriel',
      messageSid: 'SM_E2E_4',
      accountSid: 'AC_E2E',
      rawPayload: {}
    });
    assert.strictEqual(res.nextStep, 'STEP_3_PRICE');

    // 5. Elegir rango 1 ($40-55 Casco)
    res = await processWhatsAppMessage({
      phoneNumber: userPhone,
      body: '1',
      senderName: 'Gabriel',
      messageSid: 'SM_E2E_5',
      accountSid: 'AC_E2E',
      rawPayload: {}
    });
    assert.strictEqual(res.nextStep, 'STEP_4_RESULT_AND_URL');
    assert.ok(res.mediaUrl, 'Debe devolver foto de portada');
    assert.ok(res.textMessage.includes('Apartamento Minimalista en Casco Central'));
    assert.ok(res.textMessage.includes('utm_content=1-2-price_1_eco'));
    assert.ok(res.textMessage.includes('Esta es la propiedad disponible que coincide con tu búsqueda'));
    console.log('  ✅ PASS: Flujo conversacional completo E2E verificado con éxito\n');
  }

  console.log('🎉 TODOS LOS TESTS DE LA FASE 3 & 4 (CA-1 a CA-7) PASARON CON ÉXITO.');
}

runServicesTests().catch(err => {
  console.error('❌ Error en tests de WhatsApp Services:', err);
  process.exit(1);
});
