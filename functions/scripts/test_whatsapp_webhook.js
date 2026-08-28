const assert = require('assert');
const twilio = require('twilio');

// Mock Firestore before requiring compiled webhook
const mockStore = new Map();
const mockFirestore = {
  collection(colName) {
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
            mockStore.set(key, { ...existing, ...updates });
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

const { whatsappWebhook } = require('../lib/whatsapp/webhook');

// Mock response creator
function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    set(header, value) {
      this.headers[header.toLowerCase()] = value;
      return this;
    },
    send(data) {
      this.body = data;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };
}

async function runTests() {
  console.log('🧪 Iniciando Verificación de QA Gate: SPEC-WHATSAPP-BOT-F1-001\n');

  // Test 1: GET /whatsappWebhook (Health check)
  {
    console.log('▶ Test 1: GET /whatsappWebhook -> Health Check (CA-1)');
    const req = {
      method: 'GET',
      headers: {},
      url: '/whatsappWebhook'
    };
    const res = createMockRes();
    await whatsappWebhook(req, res);

    assert.strictEqual(res.statusCode, 200, 'Debe responder HTTP 200');
    assert.strictEqual(res.body.status, 'ok', 'Status debe ser "ok"');
    assert.strictEqual(res.body.service, 'venestay-whatsapp-bot', 'Service debe coincidir');
    assert.strictEqual(res.body.provider, 'twilio', 'Provider debe ser twilio');
    assert.ok(res.body.timestamp, 'Debe incluir timestamp');
    console.log('  ✅ PASS: Health check responde 200 OK con payload correcto\n');
  }

  // Test 2: POST /whatsappWebhook sin firma en modo producción (CA-2)
  {
    console.log('▶ Test 2: POST /whatsappWebhook sin X-Twilio-Signature en Prod (CA-2)');
    process.env.FUNCTIONS_EMULATOR = 'false';
    process.env.NODE_ENV = 'production';
    delete process.env.DISABLE_TWILIO_SIG_CHECK;
    process.env.TWILIO_AUTH_TOKEN = 'test_token_123456';

    const req = {
      method: 'POST',
      headers: { host: 'us-central1-venestay.cloudfunctions.net' },
      url: '/whatsappWebhook',
      body: { From: 'whatsapp:+584141234567', Body: 'Hola' }
    };
    const res = createMockRes();
    await whatsappWebhook(req, res);

    assert.strictEqual(res.statusCode, 403, 'Debe rechazar con 403 Forbidden cuando falta firma');
    console.log('  ✅ PASS: Petición sin firma rechazada con 403 Forbidden\n');
  }

  // Test 3: POST /whatsappWebhook con firma inválida en modo producción (CA-2)
  {
    console.log('▶ Test 3: POST /whatsappWebhook con firma inválida en Prod (CA-2)');
    process.env.FUNCTIONS_EMULATOR = 'false';
    process.env.NODE_ENV = 'production';
    process.env.TWILIO_AUTH_TOKEN = 'test_token_123456';

    const req = {
      method: 'POST',
      headers: {
        host: 'us-central1-venestay.cloudfunctions.net',
        'x-twilio-signature': 'invalid_signature_hash'
      },
      url: '/whatsappWebhook',
      protocol: 'https',
      body: { From: 'whatsapp:+584141234567', Body: 'Hola' }
    };
    const res = createMockRes();
    await whatsappWebhook(req, res);

    assert.strictEqual(res.statusCode, 403, 'Debe rechazar con 403 Forbidden por firma falsa');
    console.log('  ✅ PASS: Petición con firma alterada rechazada con 403 Forbidden\n');
  }

  // Test 4: POST /whatsappWebhook con firma válida (CA-2, CA-3, CA-4)
  {
    console.log('▶ Test 4: POST /whatsappWebhook con firma criptográfica válida (CA-2, CA-3, CA-4)');
    const authToken = 'valid_secret_auth_token_777';
    process.env.TWILIO_AUTH_TOKEN = authToken;
    process.env.FUNCTIONS_EMULATOR = 'false';
    process.env.NODE_ENV = 'production';

    const url = 'https://us-central1-venestay.cloudfunctions.net/whatsappWebhook';
    const params = {
      AccountSid: 'AC1234567890abcdef',
      MessageSid: 'SM1234567890abcdef',
      From: 'whatsapp:+584141234567',
      To: 'whatsapp:+15559525528',
      Body: 'Hola VeneStay, quiero alquilar en Lecheria',
      ProfileName: 'Carlos Perez'
    };

    // Calcular firma real usando twilio.getExpectedTwilioSignature
    const signature = twilio.getExpectedTwilioSignature(authToken, url, params);

    const req = {
      method: 'POST',
      headers: {
        host: 'us-central1-venestay.cloudfunctions.net',
        'x-forwarded-proto': 'https',
        'x-twilio-signature': signature
      },
      url: '/whatsappWebhook',
      originalUrl: '/whatsappWebhook',
      protocol: 'https',
      body: params
    };

    const res = createMockRes();
    await whatsappWebhook(req, res);

    assert.strictEqual(res.statusCode, 200, 'Debe responder 200 OK con firma válida');
    assert.strictEqual(res.headers['content-type'], 'text/xml', 'Header Content-Type debe ser text/xml');
    assert.ok(res.body.includes('<Response'), 'Body debe contener etiqueta <Response');
    assert.ok(res.body.includes('/>') || res.body.includes('</Response>'), 'Body debe cerrar etiqueta Response');
    console.log('  ✅ PASS: Firma verificada criptográficamente, payload procesado y TwiML XML devuelto\n');
  }

  console.log('🎉 TODOS LOS TESTS DE LA FASE 1 (CA-1 a CA-4) PASARON CON ÉXITO.');
}

runTests().catch(err => {
  console.error('❌ Fallo en la suite de pruebas:', err);
  process.exit(1);
});
