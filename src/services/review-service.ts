import {
  collection,
  addDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  query,
  where,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  Timestamp,
  FieldValue,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

export type ReviewSource = 'web_verified' | 'whatsapp_concierge' | 'magic_link';
export type ReviewSessionChannel = 'web' | 'whatsapp_magic_link';

export interface ReviewSession {
  id?: string;
  bookingId: string;
  guestId: string;
  guestName?: string;
  propertyId: string;
  status: 'PENDING' | 'SUBMITTED' | 'EXPIRED';
  ucpVerified: boolean;
  channel?: ReviewSessionChannel;
  expiresAt: Timestamp | FieldValue;
  createdAt: Timestamp | FieldValue;
}

export interface Review {
  listingId: string;
  guestId: string;
  guestName: string;
  rating: number;
  comment: string;
  createdAt: Timestamp | FieldValue;
  reviewSessionId: string;
  source?: ReviewSource;
  createdByAdminId?: string;
  stayDate?: string;
}

export interface CreateConciergeReviewInput {
  listingId: string;
  guestName: string;
  rating: number;
  comment: string;
  stayDate?: string;
  adminUid: string;
}

export interface CreateMagicLinkSessionInput {
  propertyId: string;
  guestName?: string;
  adminUid: string;
}

const SHORT_CODE_CHARS = '23456789abcdefghjkmnpqrstuvwxyz';

const generateShortReviewCode = (length = 6): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const randomValues = new Uint32Array(length);
    crypto.getRandomValues(randomValues);
    return Array.from(randomValues, (v) => SHORT_CODE_CHARS[v % SHORT_CODE_CHARS.length]).join('');
  }
  return Array.from({ length }, () =>
    SHORT_CODE_CHARS[Math.floor(Math.random() * SHORT_CODE_CHARS.length)]
  ).join('');
};

/**
 * Crea una sesión de reseña por enlace mágico corto (`/r/:code`)
 * sin requerir reserva web previa ni cuenta Auth del huésped.
 */
export const createMagicLinkReviewSession = async (
  input: CreateMagicLinkSessionInput
): Promise<{ sessionId: string; url: string }> => {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  const shortCode = generateShortReviewCode(6);

  const sessionData: Omit<ReviewSession, 'id'> = {
    bookingId: `wa_manual_${Date.now()}`,
    guestId: `magic_link_${Date.now()}`,
    ...(input.guestName?.trim() ? { guestName: input.guestName.trim() } : {}),
    propertyId: input.propertyId,
    status: 'PENDING',
    ucpVerified: true,
    channel: 'whatsapp_magic_link',
    expiresAt: Timestamp.fromDate(expiresAt),
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'reviewSessions', shortCode), sessionData);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://venestay.com';
  const url = `${origin}/r/${shortCode}`;
  return { sessionId: shortCode, url };
};

/**
 * Crea una sesión de reseña vinculada a una reserva completada.
 * Nota: Según las reglas de Firestore, esto suele requerir permisos de admin.
 */
export const createReviewSession = async (
  bookingId: string, 
  guestId: string, 
  propertyId: string
) => {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30); // 30 días de vigencia

  const sessionData: Omit<ReviewSession, 'id'> = {
    bookingId,
    guestId,
    propertyId,
    status: 'PENDING',
    ucpVerified: true,
    expiresAt: Timestamp.fromDate(expiresAt),
    createdAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, 'reviewSessions'), sessionData);
  return docRef.id;
};

/**
 * Envía una reseña utilizando un token de sesión válido.
 */
export const submitVerifiedReview = async (
  reviewData: Omit<Review, 'createdAt'>,
  sessionId: string
) => {
  // 1. Crear la reseña
  const reviewRef = await addDoc(collection(db, 'reviews'), {
    ...reviewData,
    createdAt: serverTimestamp(),
  });

  // 2. Marcar la sesión como enviada
  const sessionRef = doc(db, 'reviewSessions', sessionId);
  await updateDoc(sessionRef, {
    status: 'SUBMITTED',
    updatedAt: serverTimestamp(),
  });

  // 3. Sincronizar promedio y conteo en el listing
  try {
    await syncListingReviewStats(reviewData.listingId);
  } catch (syncError) {
    console.warn('No se pudo sincronizar stats del listing inmediatamente:', syncError);
  }

  return reviewRef.id;
};

/**
 * Obtiene la sesión de reseña pendiente para un usuario y una reserva.
 */
export const getPendingReviewSession = async (userId: string, bookingId: string) => {
  const q = query(
    collection(db, 'reviewSessions'),
    where('guestId', '==', userId),
    where('bookingId', '==', bookingId),
    where('status', '==', 'PENDING')
  );
  
  const querySnapshot = await getDocs(q);
  if (querySnapshot.empty) return null;
  
  return {
    id: querySnapshot.docs[0].id,
    ...querySnapshot.docs[0].data()
  } as ReviewSession;
};

/**
 * Obtiene una sesión de reseña por su token (ID de documento de reviewSessions).
 * Valida estado PENDING y vigencia (no expirada).
 */
export const getPendingReviewSessionByToken = async (sessionId: string): Promise<ReviewSession | null> => {
  try {
    const docRef = doc(db, 'reviewSessions', sessionId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return null;

    const session = { id: docSnap.id, ...docSnap.data() } as ReviewSession;
    if (session.status !== 'PENDING') return null;

    if (session.expiresAt) {
      const expiresAtDate =
        typeof (session.expiresAt as Timestamp)?.toDate === 'function'
          ? (session.expiresAt as Timestamp).toDate()
          : new Date(session.expiresAt as unknown as string | number);
      if (expiresAtDate < new Date()) {
        console.warn(`ReviewSession ${sessionId} ha expirado.`);
        return null;
      }
    }
    return session;
  } catch (error) {
    console.error('Error fetching review session by token:', error);
    return null;
  }
};

/**
 * Obtiene todas las reseñas de una propiedad.
 */
export const getListingReviews = async (listingId: string) => {
  const q = query(
    collection(db, 'reviews'),
    where('listingId', '==', listingId)
  );
  
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as (Review & { id: string })[];
};

/**
 * Recalcula y sincroniza `rating` y `reviewsCount` en el documento `listings/{listingId}`.
 * Debe invocarse tras crear o eliminar una reseña desde el panel de Administración.
 */
export const syncListingReviewStats = async (listingId: string): Promise<{ rating: number; reviewsCount: number }> => {
  const reviews = await getListingReviews(listingId);
  const reviewsCount = reviews.length;
  const rawAvg =
    reviewsCount > 0
      ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviewsCount
      : 0;
  const rating = Number(rawAvg.toFixed(1));

  const listingRef = doc(db, 'listings', listingId);
  await updateDoc(listingRef, {
    rating,
    reviewsCount,
    updatedAt: new Date().toISOString(),
  });

  return { rating, reviewsCount };
};

/**
 * Crea una reseña verificada Concierge (recibida por WhatsApp) directamente desde el Admin Dashboard,
 * sin requerir cuenta Auth del huésped ni sesión previa, y sincroniza las estadísticas del listing.
 */
export const createConciergeReview = async (input: CreateConciergeReviewInput) => {
  const trimmedName = input.guestName.trim();
  const trimmedComment = input.comment.trim();

  const createdAtValue = input.stayDate
    ? Timestamp.fromDate(new Date(`${input.stayDate}T12:00:00`))
    : serverTimestamp();

  const reviewDoc: Review = {
    listingId: input.listingId,
    guestId: `concierge_${Date.now()}`,
    guestName: trimmedName,
    rating: input.rating,
    comment: trimmedComment,
    createdAt: createdAtValue,
    reviewSessionId: 'admin_whatsapp_concierge',
    source: 'whatsapp_concierge',
    createdByAdminId: input.adminUid,
    ...(input.stayDate ? { stayDate: input.stayDate } : {}),
  };

  const docRef = await addDoc(collection(db, 'reviews'), reviewDoc);
  const stats = await syncListingReviewStats(input.listingId);

  return { id: docRef.id, ...stats };
};

/**
 * Elimina una reseña por su ID y recalcula las estadísticas del listing asociado.
 */
export const deleteConciergeReview = async (reviewId: string, listingId: string) => {
  await deleteDoc(doc(db, 'reviews', reviewId));
  return await syncListingReviewStats(listingId);
};
