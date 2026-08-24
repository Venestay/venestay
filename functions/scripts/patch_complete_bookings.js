/**
 * Script de parche: Marca como COMPLETED todas las reservas CONFIRMED cuya
 * endDate ya pasó. Ejecutar desde la carpeta /functions/ con:
 *   node scripts/patch_complete_bookings.js
 *
 * Requiere: GOOGLE_APPLICATION_CREDENTIALS configurado, o estar autenticado
 * con Firebase CLI (firebase login).
 */

'use strict';

const admin = require('firebase-admin');

// El DATABASE_ID del proyecto VeneStay
const DATABASE_ID = 'ai-studio-58b68c99-e33b-41f2-9d14-cb5d47474d97';

// Inicializar sin credenciales explícitas: usa Application Default Credentials
// que hereda del firebase login local.
admin.initializeApp({
  projectId: 'gen-lang-client-0727178605',
});

const db = admin.firestore();
db.settings({ databaseId: DATABASE_ID });

async function patchCompletedBookings() {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  console.log(`\n[Patch] Fecha de hoy: ${today}`);
  console.log('[Patch] Buscando reservas CONFIRMED con endDate < hoy...\n');

  const snapshot = await db
    .collection('bookings')
    .where('status', '==', 'CONFIRMED')
    .where('endDate', '<', today)
    .get();

  if (snapshot.empty) {
    console.log('[Patch] ✅ No se encontraron reservas atascadas. Todo OK.');
    return;
  }

  console.log(`[Patch] ⚠️  Encontradas ${snapshot.docs.length} reserva(s) para actualizar:`);
  snapshot.docs.forEach((doc) => {
    const d = doc.data();
    console.log(`  - Doc ID: ${doc.id} | REF: ${doc.id.toUpperCase().slice(0, 8)} | endDate: ${d.endDate} | listing: ${d.listingTitle || 'N/A'}`);
  });

  console.log('\n[Patch] Aplicando batch update → COMPLETED...');
  const batch = db.batch();

  snapshot.docs.forEach((docSnap) => {
    batch.update(docSnap.ref, {
      status: 'COMPLETED',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      statusHistory: admin.firestore.FieldValue.arrayUnion({
        status: 'COMPLETED',
        timestamp: new Date().toISOString(),
        actorId: 'system-patch',
        actorName: 'Admin Manual Patch',
        note: 'Estadía finalizada. Estado corregido manualmente por Admin (cronCompleteBookings no estaba desplegada).',
      }),
    });
  });

  await batch.commit();
  console.log(`\n[Patch] ✅ ${snapshot.docs.length} reserva(s) actualizadas a COMPLETED exitosamente.`);
}

patchCompletedBookings().catch((err) => {
  console.error('[Patch] ❌ Error:', err);
  process.exit(1);
});
