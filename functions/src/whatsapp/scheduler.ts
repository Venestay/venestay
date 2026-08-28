import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { db } from '../config/db';

const COLLECTION_NAME = 'whatsapp_sessions';
const BATCH_SIZE = 500;

/**
 * Lógica pura de purga de sesiones para ejecución programada y pruebas automatizadas.
 */
export async function runPurgeExpiredWASessions(): Promise<{ success: boolean; purgedCount: number }> {
  const now = admin.firestore.Timestamp.now();
  functions.logger.info('🧹 Iniciando purga de sesiones expiradas de WhatsApp', {
    now: now.toDate().toISOString(),
  });

  let purgedCount = 0;

  try {
    const snapshot = await db
      .collection(COLLECTION_NAME)
      .where('expiresAt', '<', now)
      .limit(BATCH_SIZE)
      .get();

    if (snapshot.empty) {
      functions.logger.info('No se encontraron sesiones de WhatsApp expiradas.');
      return { success: true, purgedCount: 0 };
    }

    const batch = db.batch();
    snapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
      purgedCount++;
    });

    await batch.commit();

    functions.logger.info('✅ Purga de sesiones de WhatsApp completada con éxito', {
      purgedCount,
    });

    return { success: true, purgedCount };
  } catch (error) {
    functions.logger.error('Error al purgar sesiones expiradas de WhatsApp', error);
    return { success: false, purgedCount };
  }
}

/**
 * Purgador programado de sesiones de WhatsApp expiradas (TTL > 24 horas).
 * SPEC-WHATSAPP-BOT-F5-001
 * Ejecución diaria a las 04:00 AM hora de Venezuela (America/Caracas).
 */
export const purgeExpiredWASessions = functions.pubsub
  .schedule('0 4 * * *')
  .timeZone('America/Caracas')
  .onRun(async () => {
    return runPurgeExpiredWASessions();
  });
