import {
  collection,
  onSnapshot,
  query,
  doc,
  getDoc,
  getDocs,
  limit,
  where,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Listing } from '@/types';

export const subscribeToListings = (
  onUpdate: (listings: Listing[]) => void,
  onError?: (error: Error) => void
) => {
  const q = query(
    collection(db, 'listings'),
    where('isPublishedFromDashboard', '==', true)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        ...doc.data(),
        id: doc.id,
      })) as Listing[];
      onUpdate(data);
    },
    onError
  );
};

export const getListingById = async (id: string): Promise<Listing | null> => {
  const docRef = doc(db, 'listings', id);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return { ...docSnap.data(), id: docSnap.id } as Listing;
  }
  return null;
};

export const getListingBySlug = async (slug: string): Promise<Listing | null> => {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  const q = query(
    collection(db, 'listings'),
    where('slug', '==', normalized),
    limit(1)
  );
  const snap = await getDocs(q);
  if (!snap.empty) {
    const first = snap.docs[0];
    return { ...first.data(), id: first.id } as Listing;
  }
  return null;
};

/**
 * Resolución dual para URLs públicas: busca primero por slug amigable
 * y cae al Document ID técnico para mantener 100% de retrocompatibilidad.
 */
export const getListingByIdOrSlug = async (identifier: string): Promise<Listing | null> => {
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  const bySlug = await getListingBySlug(trimmed);
  if (bySlug) return bySlug;

  return getListingById(trimmed);
};

/**
 * Garantiza un slug único en la colección `listings` añadiendo sufijos -2, -3... en caso de colisión.
 */
export const ensureUniqueSlug = async (
  baseSlug: string,
  excludeId?: string
): Promise<string> => {
  const cleanBase = baseSlug
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'propiedad';

  let candidate = cleanBase;
  let suffix = 2;

  while (suffix <= 50) {
    const existing = await getListingBySlug(candidate);
    if (!existing || (excludeId && existing.id === excludeId)) {
      return candidate;
    }
    candidate = `${cleanBase}-${suffix}`;
    suffix += 1;
  }

  return `${cleanBase}-${Date.now().toString().slice(-4)}`;
};

/**
 * Limpia todas las fechas bloqueadas de una propiedad.
 * USO EXCLUSIVO: administradores o el propietario del listing.
 * NO borra reservas de la colección `bookings`.
 */
export const clearListingCalendar = async (listingId: string): Promise<void> => {
  const docRef = doc(db, 'listings', listingId);
  await updateDoc(docRef, { blockedDates: [] });
};

/**
 * Reemplaza el array completo de blockedDates de una propiedad.
 * Solo el propietario o un admin deben invocar esta función (verificar en el componente llamante).
 * No cancela ni modifica reservas activas en la colección `bookings`.
 */
export const updateBlockedDates = async (
  listingId: string,
  blockedDates: string[]
): Promise<void> => {
  const docRef = doc(db, 'listings', listingId);
  await updateDoc(docRef, { blockedDates });
};

/**
 * Obtiene el listing y valida que el token coincida.
 * Devuelve null si no existe o el token es inválido.
 */
export const updateListingDetails = async (
  listingId: string,
  data: Partial<Listing>
): Promise<void> => {
  const docRef = doc(db, 'listings', listingId);
  await updateDoc(docRef, data);
};

export const getListingByIdAndToken = async (id: string, token: string): Promise<Listing | null> => {
  const listing = await getListingById(id);
  if (listing && listing.calendarAccessToken === token) {
    return listing;
  }
  return null;
};
