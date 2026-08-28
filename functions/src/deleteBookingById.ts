import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { db } from './config/db';

/**
 * SPEC-ADMIN-BOOKINGS-PURGE-001
 * Elimina una reserva por completo en cascada:
 *   - Subcolección /bookings/{id}/payments
 *   - Mensajes en /messages con bookingId == id
 *   - reviewSessions vinculadas al bookingId
 *   - Fechas liberadas de listings.blockedDates (solo si la reserva
 *     tenía un estado que bloqueaba calendario)
 *   - Documento principal /bookings/{id}
 *   - Registro de auditoría en /adminActions
 *
 * Solo accesible por tokens con custom claim admin === true.
 */
export const deleteBookingById = functions.https.onCall(
  async (data: { bookingId: string }, context) => {

    // ─── Guard: solo admins ────────────────────────────────────────────
    if (!context.auth?.token.admin) {
      throw new functions.https.HttpsError(
        'permission-denied',
        'Solo administradores pueden eliminar reservas.'
      );
    }

    const { bookingId } = data;
    if (!bookingId || typeof bookingId !== 'string') {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Se requiere un bookingId válido.'
      );
    }

    // ─── Leer documento principal ──────────────────────────────────────
    const bookingRef = db.collection('bookings').doc(bookingId);
    const bookingSnap = await bookingRef.get();

    if (!bookingSnap.exists) {
      throw new functions.https.HttpsError(
        'not-found',
        `La reserva ${bookingId} no existe.`
      );
    }

    const booking = bookingSnap.data()!;
    const listingId: string | undefined = booking.listingId;

    // ─── 1. Eliminar subcolección /payments ────────────────────────────
    let deletedPayments = 0;
    const paymentsSnap = await bookingRef.collection('payments').get();
    const paymentsBatch = db.batch();
    paymentsSnap.docs.forEach((doc) => {
      paymentsBatch.delete(doc.ref);
      deletedPayments++;
    });
    if (deletedPayments > 0) await paymentsBatch.commit();

    // ─── 2. Eliminar mensajes en /messages ─────────────────────────────
    let deletedMessages = 0;
    const messagesSnap = await db
      .collection('messages')
      .where('bookingId', '==', bookingId)
      .get();

    if (messagesSnap.size > 0) {
      // Usar lotes de hasta 400 para respetar límite de Firestore (500 ops/batch)
      const chunks = [];
      for (let i = 0; i < messagesSnap.docs.length; i += 400) {
        chunks.push(messagesSnap.docs.slice(i, i + 400));
      }
      for (const chunk of chunks) {
        const msgBatch = db.batch();
        chunk.forEach((doc) => {
          msgBatch.delete(doc.ref);
          deletedMessages++;
        });
        await msgBatch.commit();
      }
    }

    // ─── 3. Eliminar reviewSessions vinculadas ─────────────────────────
    const reviewsSnap = await db
      .collection('reviewSessions')
      .where('bookingId', '==', bookingId)
      .get();

    if (reviewsSnap.size > 0) {
      const rvBatch = db.batch();
      reviewsSnap.docs.forEach((doc) => rvBatch.delete(doc.ref));
      await rvBatch.commit();
    }

    // ─── 4. Liberar fechas en listings.blockedDates ────────────────────
    // Solo aplica si la reserva tenía un estado que bloqueaba el calendario
    const calendarBlockingStatuses = [
      'CONFIRMED',
      'AWAITING_VERIFICATION',
      'PENDING_PAYMENT',
      'PENDING_APPROVAL',
    ];

    let releasedDates = 0;
    if (listingId && calendarBlockingStatuses.includes(booking.status)) {
      const startDateStr: string | undefined = booking.startDate || booking.checkIn;
      const endDateStr: string | undefined = booking.endDate || booking.checkOut;

      if (startDateStr && endDateStr) {
        const datesToRemove: string[] = [];
        const cursor = new Date(startDateStr);
        const end = new Date(endDateStr);

        while (cursor < end) {
          datesToRemove.push(cursor.toISOString().split('T')[0]);
          cursor.setDate(cursor.getDate() + 1);
        }

        if (datesToRemove.length > 0) {
          const listingRef = db.collection('listings').doc(listingId);
          await listingRef.update({
            blockedDates: admin.firestore.FieldValue.arrayRemove(...datesToRemove),
          });
          releasedDates = datesToRemove.length;
        }
      }
    }

    // ─── 5. Eliminar documento principal de la reserva ─────────────────
    await bookingRef.delete();

    // ─── 6. Audit trail ────────────────────────────────────────────────
    await db.collection('adminActions').add({
      action: 'DELETE_BOOKING_BY_ID',
      bookingId,
      listingId: listingId ?? null,
      deletedPayments,
      deletedMessages,
      releasedDates,
      adminUid: context.auth!.uid,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
      success: true,
      deletedPayments,
      deletedMessages,
      releasedDates,
    };
  }
);
