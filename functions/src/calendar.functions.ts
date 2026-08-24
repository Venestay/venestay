import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { db } from './config/db';
import { z } from 'zod';

export const updateCalendarByTokenSchema = z.object({
  listingId: z.string().min(1, 'ID de propiedad requerido'),
  token: z.string().min(16, 'Token de acceso inválido'),
  blockedDates: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato YYYY-MM-DD requerido'))
    .max(730, 'Máximo 730 fechas bloqueables (2 años)'),
});

export const updateCalendarByToken = onCall({ region: 'us-central1' }, async (request) => {
  const data = request.data;
  
  // 1. Validate payload with Zod
  const validationResult = updateCalendarByTokenSchema.safeParse(data);
  if (!validationResult.success) {
    throw new HttpsError('invalid-argument', 'Payload inválido: ' + validationResult.error.message);
  }

  const { listingId, token, blockedDates } = validationResult.data;

  // 2. Read listing
  const listingRef = db.collection('listings').doc(listingId);
  const listingSnap = await listingRef.get();

  if (!listingSnap.exists) {
    throw new HttpsError('not-found', 'Propiedad no encontrada');
  }

  const listingData = listingSnap.data();

  // 3. Verify token
  if (!listingData?.calendarAccessToken || listingData.calendarAccessToken !== token) {
    throw new HttpsError('permission-denied', 'Token inválido o expirado'); // 403 Forbidden
  }

  // 4. Update blocked dates
  await listingRef.update({
    blockedDates: blockedDates,
    updatedAt: new Date().toISOString()
  });

  return { success: true, message: 'Calendario actualizado exitosamente' };
});

export const getReservedDatesByToken = onCall({ region: 'us-central1' }, async (request) => {
  const data = request.data;
  const { listingId, token } = data;

  if (!listingId || !token) {
    throw new HttpsError('invalid-argument', 'Missing listingId or token');
  }

  // Verify token
  const listingRef = db.collection('listings').doc(listingId);
  const listingSnap = await listingRef.get();

  if (!listingSnap.exists) {
    throw new HttpsError('not-found', 'Propiedad no encontrada');
  }

  const listingData = listingSnap.data();

  if (!listingData?.calendarAccessToken || listingData.calendarAccessToken !== token) {
    throw new HttpsError('permission-denied', 'Token inválido o expirado'); // 403 Forbidden
  }

  // Fetch bookings
  const bookingsRef = db.collection('bookings');
  const q = bookingsRef.where('listingId', '==', listingId).where('status', 'in', ['CONFIRMED', 'AWAITING_VERIFICATION', 'PENDING_PAYMENT', 'PENDING_APPROVAL']);
  
  const querySnapshot = await q.get();
  
  const reservedDates = querySnapshot.docs.map(doc => {
    const d = doc.data();
    return {
      start: d.startDate,
      end: d.endDate,
      type: ['CONFIRMED', 'AWAITING_VERIFICATION', 'PENDING_PAYMENT'].includes(d.status) ? 'confirmed' : 'pending'
    };
  });

  return { reservedDates };
});
