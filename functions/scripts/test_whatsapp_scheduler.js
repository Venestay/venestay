const assert = require('assert');

// Mock Firestore data store for sessions
const mockStore = new Map();

const mockFirestore = {
  collection(colName) {
    return {
      where(field, op, value) {
        return {
          limit(num) {
            return {
              async get() {
                const nowMs = typeof value.toDate === 'function' ? value.toDate().getTime() : new Date(value).getTime();
                const matchedDocs = [];

                for (const [key, data] of mockStore.entries()) {
                  if (key.startsWith(`${colName}/`)) {
                    const expMs = typeof data.expiresAt.toDate === 'function' ? data.expiresAt.toDate().getTime() : new Date(data.expiresAt).getTime();
                    if (op === '<' && expMs < nowMs) {
                      matchedDocs.push({
                        id: key.replace(`${colName}/`, ''),
                        ref: { id: key },
                        data: () => ({ ...data })
                      });
                    }
                  }
                }

                return {
                  empty: matchedDocs.length === 0,
                  docs: matchedDocs.slice(0, num)
                };
              }
            };
          }
        };
      }
    };
  },
  batch() {
    const deletes = [];
    return {
      delete(ref) {
        deletes.push(ref.id);
      },
      async commit() {
        for (const id of deletes) {
          mockStore.delete(id);
        }
      }
    };
  }
};

const dbConfig = require('../lib/config/db');
Object.defineProperty(dbConfig, 'db', {
  value: mockFirestore,
  writable: true
});

const { runPurgeExpiredWASessions } = require('../lib/whatsapp/scheduler');

async function runSchedulerTests() {
  console.log('🧪 Iniciando Verificación de QA Gate: SPEC-WHATSAPP-BOT-F5-001 (Scheduler)\n');

  // Test 1: Purga de sesiones expiradas preservando activas
  {
    console.log('▶ Test 1: Purgar sesiones vencidas (> 24h) y preservar sesiones activas (< 24h)');
    mockStore.clear();

    const nowMs = Date.now();

    // 2 sesiones expiradas
    mockStore.set('whatsapp_sessions/+584140000001', {
      phoneNumber: '+584140000001',
      currentStep: 'MAIN_MENU',
      expiresAt: { toDate: () => new Date(nowMs - 5 * 60 * 60 * 1000) } // Expiró hace 5 horas
    });
    mockStore.set('whatsapp_sessions/+584140000002', {
      phoneNumber: '+584140000002',
      currentStep: 'STEP_2_PRICE',
      expiresAt: { toDate: () => new Date(nowMs - 2 * 60 * 60 * 1000) } // Expiró hace 2 horas
    });

    // 1 sesión activa
    mockStore.set('whatsapp_sessions/+584140000003', {
      phoneNumber: '+584140000003',
      currentStep: 'STEP_1_CAPACITY',
      expiresAt: { toDate: () => new Date(nowMs + 18 * 60 * 60 * 1000) } // Expira en 18 horas
    });

    const result = await runPurgeExpiredWASessions();

    assert.strictEqual(result.success, true, 'La ejecución del scheduler debe ser exitosa');
    assert.strictEqual(result.purgedCount, 2, 'Debe haber purgado exactamente 2 documentos');

    assert.strictEqual(mockStore.has('whatsapp_sessions/+584140000001'), false, 'Sesión 1 expirada debe eliminarse');
    assert.strictEqual(mockStore.has('whatsapp_sessions/+584140000002'), false, 'Sesión 2 expirada debe eliminarse');
    assert.strictEqual(mockStore.has('whatsapp_sessions/+584140000003'), true, 'Sesión 3 activa DEBE PRESERVARSE');

    console.log('  ✅ PASS: 2 sesiones expiradas purgadas por lotes y 1 sesión activa preservada intacta\n');
  }

  // Test 2: Ejecución cuando no hay sesiones expiradas
  {
    console.log('▶ Test 2: Ejecución limpia cuando no hay sesiones vencidas');
    const result = await runPurgeExpiredWASessions();

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.purgedCount, 0, 'No debe purgar ningún documento');
    assert.strictEqual(mockStore.size, 1, 'La sesión activa sigue existiendo');
    console.log('  ✅ PASS: Ejecución idempotente con 0 documentos eliminados\n');
  }

  console.log('🎉 TODOS LOS TESTS DE LA FASE 5 PASARON CON ÉXITO.');
}

runSchedulerTests().catch(err => {
  console.error('❌ Error en tests de WhatsApp Scheduler:', err);
  process.exit(1);
});
