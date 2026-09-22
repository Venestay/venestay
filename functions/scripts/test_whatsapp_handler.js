const assert = require('assert');

// Mock Firestore before requiring compiled handler
const mockStore = new Map();
const mockListings = [
  {
    id: 'lec-101',
    slug: 'apartamento-mansion-lecheria',
    title: 'Apartamento Minimalista en Casco Central',
    city: 'Lechería',
    sector: 'Casco Central / Playa Mansa',
    status: 'active',
    maxGuests: 4,
    pricePerNight: 85,
    rating: 4.95,
    reviewsCount: 28,
    images: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'],
    amenities: ['Planta Eléctrica 100%', 'Pozo de Agua Profundo', 'Internet Fibra Óptica 300Mbps']
  }
];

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
              return {
                empty: true,
                docs: []
              };
            }
          };
        }
      };
    }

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

// Override config/db
const dbConfig = require('../lib/config/db');
Object.defineProperty(dbConfig, 'db', {
  value: mockFirestore,
  writable: true
});

const {
  processWhatsAppMessage,
  getOrCreateSession,
  updateSessionStep
} = require('../lib/whatsapp/handler');

async function runHandlerTests() {
  console.log('🧪 Iniciando Verificación de State Machine: SPEC-WHATSAPP-BOT-F2-001\n');

  const testPhone = '+584149998877';

  // Test 1: Sesión Nueva -> MAIN_MENU (CA-1)
  {
    console.log('▶ Test 1: Sesión Nueva -> Crea documento y entrega MAIN_MENU (CA-1)');
    mockStore.clear();

    const incoming = {
      phoneNumber: testPhone,
      body: 'Buenas tardes',
      senderName: 'Maria Rodriguez',
      messageSid: 'SM111',
      accountSid: 'AC111',
      rawPayload: {}
    };

    const response = await processWhatsAppMessage(incoming);

    assert.strictEqual(response.nextStep, 'MAIN_MENU', 'Next step debe ser MAIN_MENU');
    assert.ok(response.textMessage.includes('asistente oficial de *VeneStay*'), 'Debe incluir bienvenida');
    assert.ok(response.textMessage.includes('Maria Rodriguez'), 'Debe saludar por nombre si existe');

    const saved = mockStore.get(`whatsapp_sessions/${testPhone}`);
    assert.ok(saved, 'Debe persistir sesión en Firestore');
    assert.strictEqual(saved.currentStep, 'MAIN_MENU');
    assert.strictEqual(saved.city, 'Lechería');
    console.log('  ✅ PASS: Sesión nueva creada en Firestore con estado MAIN_MENU\n');
  }

  // Test 2: TTL Expirado (> 24h) -> Reset a MAIN_MENU (CA-2)
  {
    console.log('▶ Test 2: Sesión Expirada (TTL > 24h) -> Resetea a MAIN_MENU (CA-2)');
    const expiredTimestamp = {
      toDate: () => new Date(Date.now() - 25 * 60 * 60 * 1000) // 25 horas atrás
    };

    mockStore.set(`whatsapp_sessions/${testPhone}`, {
      phoneNumber: testPhone,
      senderName: 'Maria Rodriguez',
      currentStep: 'STEP_2_PRICE',
      city: 'Lechería',
      criteria: { capacityKey: '3-4' },
      expiresAt: expiredTimestamp
    });

    const incoming = {
      phoneNumber: testPhone,
      body: 'hola',
      senderName: 'Maria Rodriguez',
      messageSid: 'SM222',
      accountSid: 'AC111',
      rawPayload: {}
    };

    const response = await processWhatsAppMessage(incoming);
    assert.strictEqual(response.nextStep, 'MAIN_MENU', 'Sesión expirada debe resetear a MAIN_MENU');
    console.log('  ✅ PASS: Sesión expirada reseteada correctamente\n');
  }

  // Test 3: Transición MAIN_MENU -> STEP_1_DATES -> STEP_2_CAPACITY -> STEP_3_PRICE (CA-4)
  {
    console.log('▶ Test 3: Transición MAIN_MENU -> STEP_1_DATES -> STEP_2_CAPACITY -> STEP_3_PRICE (CA-4)');
    
    // Paso 1: Usuario elige opción 1 en menú principal (Consultar disponibilidad)
    await updateSessionStep(testPhone, 'MAIN_MENU');
    let response = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: '1',
      senderName: 'Maria Rodriguez',
      messageSid: 'SM333',
      accountSid: 'AC111',
      rawPayload: {}
    });

    assert.strictEqual(response.nextStep, 'STEP_1_DATES');
    assert.ok(response.textMessage.includes('Paso 1 de 3: Fechas de Estadía'));

    // Paso 2: Usuario elige "Este fin de semana" (opción 1)
    response = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: '1',
      senderName: 'Maria Rodriguez',
      messageSid: 'SM444',
      accountSid: 'AC111',
      rawPayload: {}
    });

    assert.strictEqual(response.nextStep, 'STEP_2_CAPACITY');
    assert.ok(response.textMessage.includes('Paso 2 de 3: Capacidad del Apartamento'));

    // Paso 3: Usuario elige 3-4 personas escribiendo "2"
    response = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: '2',
      senderName: 'Maria Rodriguez',
      messageSid: 'SM555',
      accountSid: 'AC111',
      rawPayload: {}
    });

    assert.strictEqual(response.nextStep, 'STEP_3_PRICE');
    assert.ok(response.textMessage.includes('Paso 3 de 3: Rango de Precios'));

    const saved = mockStore.get(`whatsapp_sessions/${testPhone}`);
    assert.strictEqual(saved.criteria.capacityKey, '3-4', 'Criteria debe registrar 3-4 personas');
    assert.strictEqual(saved.criteria.dateRangeKey, 'this_weekend', 'Criteria debe registrar fecha');
    console.log('  ✅ PASS: Fechas y capacidad 3-4 seleccionadas y transicionado a STEP_3_PRICE\n');
  }

  // Test 4: Selección de Precio en STEP_3_PRICE -> STEP_4_RESULT_AND_URL (CA-5)
  {
    console.log('▶ Test 4: Selección de Rango en STEP_3_PRICE -> STEP_4_RESULT_AND_URL (CA-5)');
    const response = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: '1', // Elige rango económico/medio de 3-4 (Puerto Bahía $75-95)
      senderName: 'Maria Rodriguez',
      messageSid: 'SM666',
      accountSid: 'AC111',
      rawPayload: {}
    });

    assert.strictEqual(response.nextStep, 'STEP_4_RESULT_AND_URL');
    assert.ok(response.textMessage.includes('Esta es la propiedad disponible que coincide con tu búsqueda'));

    const saved = mockStore.get(`whatsapp_sessions/${testPhone}`);
    assert.strictEqual(saved.criteria.selectedPriceRange, 'price_2_eco');
    console.log('  ✅ PASS: Rango de precio guardado y transicionado a resultado limpio\n');

    // Test 4b: En STEP_4_RESULT_AND_URL, la opción 2 transiciona a HUMAN_AGENT (Asesor)
    const advisorRes = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: '2',
      senderName: 'Pedro Perez',
      messageSid: 'SM1122',
      accountSid: 'AC111',
      rawPayload: {}
    });
    assert.strictEqual(advisorRes.nextStep, 'HUMAN_AGENT');
    assert.ok(advisorRes.textMessage.includes('Soporte VeneStay en Lechería'));
    console.log('  ✅ PASS: Opción 2 en resultado transiciona directamente a Asesor Humano\n');
  }

  // Test 5: Comandos Globales: "reserva", "asesor", "menu" (CA-3, CA-5)
  {
    console.log('▶ Test 5: Comandos Globales directos ("reserva", "asesor", "0") (CA-3, CA-5)');

    // Comando reserva
    let response = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: 'reserva',
      senderName: 'Maria Rodriguez',
      messageSid: 'SM777',
      accountSid: 'AC111',
      rawPayload: {}
    });
    assert.strictEqual(response.nextStep, 'LOOKUP_BOOKING');

    // Comando asesor
    response = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: 'necesito hablar con un asesor',
      senderName: 'Maria Rodriguez',
      messageSid: 'SM888',
      accountSid: 'AC111',
      rawPayload: {}
    });
    assert.strictEqual(response.nextStep, 'HUMAN_AGENT');
    assert.ok(response.textMessage.includes('Soporte VeneStay en Lechería'));

    // Reset a menú con 0
    response = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: '0',
      senderName: 'Maria Rodriguez',
      messageSid: 'SM999',
      accountSid: 'AC111',
      rawPayload: {}
    });
    assert.strictEqual(response.nextStep, 'MAIN_MENU');
    console.log('  ✅ PASS: Parser híbrido procesa intenciones globales correctamente\n');
  }

  // Test 6: Textos de Botones Interactivos ('1 a 2 Personas', '$40-$55 Casco Central')
  {
    console.log('▶ Test 6: Textos exactos de Botones Interactivos Twilio/WhatsApp (CA-1, CA-2)');

    await updateSessionStep(testPhone, 'STEP_2_CAPACITY', { dateRangeKey: 'flexible' });
    let response = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: '1 a 2 Personas',
      senderName: 'Carlos Rodriguez',
      messageSid: 'SM1001',
      accountSid: 'AC111',
      rawPayload: {}
    });

    assert.strictEqual(response.nextStep, 'STEP_3_PRICE', 'Al hacer clic en "1 a 2 Personas" debe pasar a STEP_3_PRICE sin bucle');
    assert.ok(response.textMessage.includes('Paso 3 de 3: Rango de Precios'));

    const saved = mockStore.get(`whatsapp_sessions/${testPhone}`);
    assert.strictEqual(saved.criteria.capacityKey, '1-2');

    // Clic en botón de precio para 1-2
    response = await processWhatsAppMessage({
      phoneNumber: testPhone,
      body: '$40-$55 Casco Central',
      senderName: 'Carlos Rodriguez',
      messageSid: 'SM1002',
      accountSid: 'AC111',
      rawPayload: {}
    });

    assert.strictEqual(response.nextStep, 'STEP_4_RESULT_AND_URL', 'Al hacer clic en "$40-$55 Casco Central" debe entregar la ficha');
    console.log('  ✅ PASS: Clics en botones interactivos "1 a 2 Personas" y "$40-$55 Casco Central" procesados correctamente sin bucle\n');
  }

  console.log('🎉 TODOS LOS TESTS DE LA FASE 2 (CA-1 a CA-6) PASARON CON ÉXITO.');
}

runHandlerTests().catch(err => {
  console.error('❌ Error en tests de State Machine:', err);
  process.exit(1);
});
