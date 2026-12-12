import * as functions from 'firebase-functions';
import { db } from '../config/db';
import {
  WhatsAppCapacityKey,
  ListingSearchResult,
  BookingLookupResult,
  PriceRangeConfig,
} from './types';
import {
  diffNights,
  formatDateRangeLabel,
  hasDateOverlap,
  isBlockedDateInRange,
} from './datePicker';

const OCCUPYING_BOOKING_STATUSES = [
  'PENDING_PAYMENT',
  'AWAITING_VERIFICATION',
  'CONFIRMED',
];

// NOTA DE ESCALABILIDAD FUTURA: A medida que se incorporen más propiedades en Firestore,
// los rangos de precio pueden expandirse o computarse dinámicamente según percentiles de inventario.
export const PRICE_RANGES_CONFIG: Record<string, PriceRangeConfig> = {
  // Capacidad 1-2 personas
  price_1_eco: {
    id: 'price_1_eco',
    capacityKey: '1-2',
    label: '$50-65 / noche',
    minPrice: 50,
    maxPrice: 65,
    zone: 'Lechería',
  },
  price_1_mid: {
    id: 'price_1_mid',
    capacityKey: '1-2',
    label: '$70-95 / noche',
    minPrice: 70,
    maxPrice: 95,
    zone: 'Lechería',
  },
  price_1_high: {
    id: 'price_1_high',
    capacityKey: '1-2',
    label: '$100-140 / noche',
    minPrice: 100,
    maxPrice: 140,
    zone: 'Lechería',
  },
  // Capacidad 3-4 personas
  price_2_eco: {
    id: 'price_2_eco',
    capacityKey: '3-4',
    label: '$50-70 / noche',
    minPrice: 50,
    maxPrice: 70,
    zone: 'Lechería',
  },
  price_2_mid: {
    id: 'price_2_mid',
    capacityKey: '3-4',
    label: '$75-95 / noche',
    minPrice: 75,
    maxPrice: 95,
    zone: 'Lechería',
  },
  price_2_high: {
    id: 'price_2_high',
    capacityKey: '3-4',
    label: '$100-140 / noche',
    minPrice: 100,
    maxPrice: 140,
    zone: 'Lechería',
  },
  // Capacidad 5-8 personas
  price_3_eco: {
    id: 'price_3_eco',
    capacityKey: '5-8',
    label: '$65-95 / noche',
    minPrice: 65,
    maxPrice: 95,
    zone: 'Lechería',
  },
  price_3_mid: {
    id: 'price_3_mid',
    capacityKey: '5-8',
    label: '$100-150 / noche',
    minPrice: 100,
    maxPrice: 150,
    zone: 'Lechería',
  },
  price_3_high: {
    id: 'price_3_high',
    capacityKey: '5-8',
    label: '$160-300 / noche',
    minPrice: 160,
    maxPrice: 300,
    zone: 'Lechería',
  },
  // Aliases defensivos retrocompatibles
  price_2_lux: {
    id: 'price_2_lux',
    capacityKey: '3-4',
    label: '$100-140 / noche',
    minPrice: 100,
    maxPrice: 140,
    zone: 'Lechería',
  },
};

/**
 * Normaliza un título a slug URL-safe removiendo acentos/diacríticos en español.
 */
function slugifyListingTitle(title: string, fallback: string): string {
  const normalized = (title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 96)
    .replace(/-+$/g, '');

  return normalized || fallback;
}

/**
 * Genera un enlace deep link con todos los parámetros UTM para atribución en GA4.
 * Prioriza el slug legible de la propiedad y cae al listingId técnico si falta.
 */
export function buildDeepLink(
  listingId: string,
  slug: string,
  capacityKey: string,
  priceRangeId: string
): string {
  const pathSegment = slug && slug.trim() ? slug.trim() : listingId;
  return `https://www.venestay.com/listing/${encodeURIComponent(pathSegment)}?utm_source=whatsapp&utm_medium=bot&utm_campaign=lecheria-bot&utm_content=${encodeURIComponent(
    capacityKey
  )}-${encodeURIComponent(priceRangeId)}`;
}


/**
 * Normaliza un número telefónico eliminando caracteres no numéricos excepto el signo '+'.
 */
function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

/**
 * Consulta dinámica de propiedades activas disponibles en Lechería ordenadas por relevancia
 * (coincidencia exacta primero, luego por capacidad, luego resto disponible).
 */
export async function searchAvailableListingsService(
  capacityKey: WhatsAppCapacityKey,
  priceRangeId: string,
  _dateRangeKey?: string,
  customDates?: { checkIn: string; checkOut: string }
): Promise<ListingSearchResult[]> {
  const isAllPrices = priceRangeId === 'price_all';
  const range = isAllPrices
    ? {
        id: 'price_all',
        capacityKey,
        label: 'Todas las opciones',
        minPrice: 0,
        maxPrice: 99999,
        zone: 'Lechería',
      }
    : PRICE_RANGES_CONFIG[priceRangeId] || {
        id: priceRangeId,
        capacityKey,
        label: 'Rango Estándar',
        minPrice: 40,
        maxPrice: 300,
        zone: 'Lechería',
      };

  const minGuests = capacityKey === '1-2' ? 1 : capacityKey === '3-4' ? 3 : 5;

  try {
    // 1. Obtener todas las propiedades de la colección listings
    const snapshot = await db.collection('listings').get();

    if (snapshot.empty) {
      functions.logger.warn('La colección listings de Firestore está vacía');
      return [];
    }

    // 1b. Si hay fechas exactas, consultar reservas activas en Firestore para descartar ocupados
    const bookedListingIds = new Set<string>();
    const hasCustomDates = Boolean(customDates?.checkIn && customDates?.checkOut);
    if (hasCustomDates && customDates) {
      try {
        const bookingsSnap = await db
          .collection('bookings')
          .where('status', 'in', OCCUPYING_BOOKING_STATUSES)
          .get();

        bookingsSnap.docs.forEach((bDoc) => {
          const b = bDoc.data();
          const bListingId = typeof b.listingId === 'string' ? b.listingId : '';
          const bStart = String(b.startDate || b.checkIn || '').slice(0, 10);
          const bEnd = String(b.endDate || b.checkOut || '').slice(0, 10);
          if (
            bListingId &&
            bStart &&
            bEnd &&
            hasDateOverlap(customDates.checkIn, customDates.checkOut, bStart, bEnd)
          ) {
            bookedListingIds.add(bListingId);
          }
        });
      } catch (bookingErr) {
        functions.logger.warn('No se pudo consultar bookings para filtro de fechas', {
          error: bookingErr instanceof Error ? bookingErr.message : String(bookingErr),
        });
      }
    }

    const requestedDates =
      hasCustomDates && customDates
        ? {
            checkIn: customDates.checkIn,
            checkOut: customDates.checkOut,
            nights: Math.max(1, diffNights(customDates.checkIn, customDates.checkOut)),
            label: formatDateRangeLabel(customDates.checkIn, customDates.checkOut),
          }
        : undefined;

    const allListings = snapshot.docs
      .map((doc) => {
        const d = doc.data();
        const cityStr = String(d.city || '').toLowerCase();
        const locationStr = String(d.location || d.sector || d.manualAddress || '').toLowerCase();
        const titleStr = String(d.title || '').toLowerCase();

        const isLecheria =
          cityStr.includes('lecheria') ||
          cityStr.includes('lechería') ||
          locationStr.includes('lecheria') ||
          locationStr.includes('lechería') ||
          locationStr.includes('morro') ||
          titleStr.includes('lecheria') ||
          titleStr.includes('lechería');

        const isActive =
          d.status === undefined ||
          d.status === null ||
          d.status === 'active' ||
          d.status === 'ACTIVE' ||
          d.isPublishedFromDashboard === true;

        const imagesArray: string[] =
          Array.isArray(d.images) && d.images.length > 0
            ? d.images
            : typeof d.imageUrl === 'string' && d.imageUrl
              ? [d.imageUrl]
              : typeof d.photoURL === 'string' && d.photoURL
                ? [d.photoURL]
                : [];

        const blockedDates: string[] = Array.isArray(d.blockedDates) ? d.blockedDates : [];

        // Verificar disponibilidad real en [checkIn, checkOut): blockedDates + bookings activas
        let isDateAvailable = true;
        if (hasCustomDates && customDates) {
          const hasBlocked = blockedDates.some((dateStr) =>
            isBlockedDateInRange(String(dateStr), customDates.checkIn, customDates.checkOut)
          );
          const hasBookingConflict = bookedListingIds.has(doc.id);
          isDateAvailable = !hasBlocked && !hasBookingConflict;
        }

        return {
          id: doc.id,
          slug:
            typeof d.slug === 'string' && d.slug.trim()
              ? d.slug.trim()
              : slugifyListingTitle(d.title || '', doc.id),
          title: d.title || 'Alojamiento Exclusivo en Lechería',
          description: d.description || '',
          pricePerNight: typeof d.pricePerNight === 'number' ? d.pricePerNight : 50,
          city: d.city || 'Lechería',
          location: d.location || d.sector || d.manualAddress || 'Lechería',
          rating: typeof d.rating === 'number' ? d.rating : 4.9,
          reviewsCount: typeof d.reviewsCount === 'number' ? d.reviewsCount : 12,
          images: imagesArray,
          amenities: Array.isArray(d.amenities) ? d.amenities : [],
          maxGuests: typeof d.maxGuests === 'number' ? d.maxGuests : 2,
          bedrooms: typeof d.bedrooms === 'number' ? d.bedrooms : typeof d.bedrooms === 'string' && !isNaN(Number(d.bedrooms)) ? Number(d.bedrooms) : undefined,
          baths: typeof d.baths === 'number' ? d.baths : typeof d.baths === 'string' && !isNaN(Number(d.baths)) ? Number(d.baths) : undefined,
          isLecheria,
          isActive,
          isDateAvailable,
        };
      })
      .filter((item) => item.isActive !== false);

    if (allListings.length === 0) {
      functions.logger.warn('No se encontraron listings activos tras el filtrado');
      return [];
    }

    // Filtrar prioritariamente por Lechería (si existen), sino usar todo el inventario activo
    const lecheriaListings = allListings.filter((item) => item.isLecheria);
    const baseCandidates = lecheriaListings.length > 0 ? lecheriaListings : allListings;

    // Si el usuario pidió fechas exactas, descartar estrictamente los ocupados
    const candidateListings = hasCustomDates
      ? baseCandidates.filter((item) => item.isDateAvailable)
      : baseCandidates;

    if (candidateListings.length === 0) {
      return [];
    }

    const byRatingDesc = (a: { rating?: number }, b: { rating?: number }) =>
      (b.rating || 0) - (a.rating || 0);
    const byPriceAscThenRating = (
      a: { pricePerNight: number; rating?: number },
      b: { pricePerNight: number; rating?: number }
    ) => a.pricePerNight - b.pricePerNight || (b.rating || 0) - (a.rating || 0);
    const exactSorter = isAllPrices ? byPriceAscThenRating : byRatingDesc;

    // 2. Ordenar en tiers sin duplicar: exactos -> capacidad -> resto disponible
    const exactMatches = candidateListings
      .filter(
        (item) =>
          item.isDateAvailable &&
          item.maxGuests >= minGuests &&
          item.pricePerNight >= range.minPrice &&
          item.pricePerNight <= range.maxPrice
      )
      .sort(exactSorter);

    const exactIds = new Set(exactMatches.map((item) => item.id));

    const capacityMatches = candidateListings
      .filter((item) => !exactIds.has(item.id) && item.maxGuests >= minGuests)
      .sort(byRatingDesc);

    const capacityIds = new Set(capacityMatches.map((item) => item.id));

    const otherMatches = candidateListings
      .filter((item) => !exactIds.has(item.id) && !capacityIds.has(item.id))
      .sort(byRatingDesc);

    const toResult = (
      item: (typeof candidateListings)[number],
      isFallback: boolean
    ): ListingSearchResult => ({
      ...item,
      url: buildDeepLink(item.id, item.slug, capacityKey, range.id),
      isFallback,
      requestedDates,
    });

    return [
      ...exactMatches.map((item) => toResult(item, false)),
      ...capacityMatches.map((item) => toResult(item, true)),
      ...otherMatches.map((item) => toResult(item, true)),
    ];
  } catch (error) {
    functions.logger.error('Error al consultar listings en Firestore', error);
    return [];
  }
}

/**
 * Consulta dinámica que retorna la mejor propiedad disponible (retrocompatible).
 */
export async function searchListingsService(
  capacityKey: WhatsAppCapacityKey,
  priceRangeId: string,
  dateRangeKey?: string,
  customDates?: { checkIn: string; checkOut: string }
): Promise<ListingSearchResult | null> {
  const results = await searchAvailableListingsService(
    capacityKey,
    priceRangeId,
    dateRangeKey,
    customDates
  );
  return results[0] ?? null;
}

/**
 * Consulta de reservas existentes con verificación estricta de identidad por número de teléfono.
 * (Regla Absoluta 4: El bot solo efectúa lecturas y verifica que guestPhone coincida).
 */
export async function lookupBookingByPhoneService(
  phoneNumber: string,
  bookingCodeInput: string
): Promise<BookingLookupResult> {
  const cleanPhone = normalizePhone(phoneNumber);
  const cleanCode = bookingCodeInput.replace(/^(?:ref:?\s*|#\s*)/i, '').trim();

  try {
    // 1. Consultar reservas donde guestPhone coincida con el número verificado del chat
    const snapshot = await db
      .collection('bookings')
      .where('guestPhone', '==', phoneNumber)
      .get();

    const isMatch = (docId: string, d: Record<string, unknown>) => {
      const lowerCode = cleanCode.toLowerCase();
      const idMatch = docId.toLowerCase().includes(lowerCode) || lowerCode.includes(docId.slice(0, 8).toLowerCase());
      const codeMatch = typeof d.bookingCode === 'string' && d.bookingCode.toLowerCase().includes(lowerCode);
      const refMatch = typeof d.paymentReference === 'string' && d.paymentReference.toLowerCase().includes(lowerCode);
      return idMatch || codeMatch || refMatch;
    };

    let matchingDoc = snapshot.docs.find((doc) => isMatch(doc.id, doc.data()));

    // Si no encontró con el formato exacto, intentar con el teléfono normalizado sin signo +
    if (!matchingDoc && snapshot.empty) {
      const fallbackSnapshot = await db
        .collection('bookings')
        .where('guestPhone', '==', cleanPhone)
        .get();

      matchingDoc = fallbackSnapshot.docs.find((doc) => isMatch(doc.id, doc.data()));
    }

    if (!matchingDoc) {
      return {
        found: false,
        message: `No se encontró ninguna reserva asociada a la referencia *REF: ${cleanCode}* para el número *${phoneNumber}*.`,
      };
    }

    const data = matchingDoc.data();
    const formattedRef = data.bookingCode
      ? (String(data.bookingCode).startsWith('REF:') ? String(data.bookingCode) : `REF: ${data.bookingCode}`)
      : `REF: ${matchingDoc.id.slice(0, 8)}`;

    return {
      found: true,
      bookingId: matchingDoc.id,
      displayCode: formattedRef,
      status: data.status || 'CONFIRMED',
      listingTitle: data.listingTitle || 'Alojamiento VeneStay Lechería',
      startDate: data.startDate || 'Pendiente',
      endDate: data.endDate || 'Pendiente',
      hostName: data.ownerName || data.hostName || 'Anfitrión VeneStay Verificado',
      hostPhone: data.ownerPhone || data.hostPhone || '+58 414-VENESTAY',
      locationUrl: data.locationUrl || 'https://maps.google.com/?q=Lecheria+Anzoategui',
      totalAmount: data.totalAmount || 0,
      paidAmount: data.paidAmount || (data.totalAmount ? data.totalAmount * 0.2 : 0),
      remainingAmount: data.remainingAmount || (data.totalAmount ? data.totalAmount * 0.8 : 0),
    };
  } catch (error) {
    functions.logger.error('Error al consultar bookings en Firestore', error);
    return {
      found: false,
      message: 'Ocurrió un error temporal al consultar el sistema de reservas. Intenta nuevamente más tarde.',
    };
  }
}
