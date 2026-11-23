import { ListingSearchResult, BookingLookupResult, BotStepResponse } from './types';
import { buildStep4ResultInteractive } from './interactive';

/**
 * Formatea las comodidades reales de la propiedad desde Firestore con iconos limpios y amigables.
 */
export function formatRealAmenities(amenities: string[]): string {
  if (!amenities || !Array.isArray(amenities) || amenities.length === 0) {
    return '• 🏡 Totalmente amoblada y equipada';
  }

  const iconMatchers: Array<{ test: (s: string) => boolean; icon: string }> = [
    { test: (s) => s.includes('wifi') || s.includes('internet') || s.includes('fibra') || s.includes('starlink'), icon: '📶' },
    { test: (s) => s.includes('piscina') || s.includes('pool'), icon: '🏊' },
    { test: (s) => s.includes('estacionamiento') || s.includes('parking') || s.includes('garaje'), icon: '🚗' },
    { test: (s) => s.includes('cocina') || s.includes('kitchen'), icon: '🍳' },
    { test: (s) => s.includes('tanque') || s.includes('pozo') || s.includes('agua'), icon: '💧' },
    { test: (s) => s.includes('planta') || s.includes('generador') || s.includes('power'), icon: '⚡' },
    { test: (s) => s.includes('tv'), icon: '📺' },
    { test: (s) => s.includes('aire') || s.includes('a/a') || s.includes('ac'), icon: '❄️' },
    { test: (s) => s.includes('seguridad') || s.includes('vigilancia'), icon: '🔒' },
    { test: (s) => s.includes('muelle') || s.includes('canal') || s.includes('marina'), icon: '⚓' },
    { test: (s) => s.includes('parrillera') || s.includes('bbq'), icon: '🍖' },
    { test: (s) => s.includes('vista al mar') || s.includes('playa'), icon: '🌊' },
    { test: (s) => s.includes('calentador'), icon: '🚿' },
    { test: (s) => s.includes('purificador'), icon: '🧊' },
    { test: (s) => s.includes('electrodom'), icon: '🔌' },
  ];

  const formatted = amenities.slice(0, 8).map((amenity) => {
    const lower = amenity.toLowerCase();
    const matched = iconMatchers.find((m) => m.test(lower));
    const icon = matched ? matched.icon : '✨';
    return `• ${icon} ${amenity}`;
  });

  return formatted.join('\n');
}

/**
 * Alias retrocompatible para suites de pruebas existentes.
 */
export const formatAmenityBadges = formatRealAmenities;

/**
 * Construye la Ficha Enriquecida para entregar la propiedad y el Deep Link con UTM.
 */
export function buildListingCardResponse(
  listing: ListingSearchResult,
  hasMoreOptions = false
): BotStepResponse {
  const amenitiesText = formatRealAmenities(listing.amenities);
  const coverImage = listing.images && listing.images.length > 0 ? listing.images[0] : undefined;

  const fallbackNotice = listing.isFallback
    ? `_💡 Nota: No encontramos coincidencia exacta para esas fechas/rango, pero esta opción cercana es ideal:_\n\n`
    : '';

  const capacityDetail =
    typeof listing.bedrooms === 'number' && typeof listing.baths === 'number'
      ? ` (${listing.bedrooms} Hab / ${listing.baths} Baños)`
      : listing.maxGuests <= 2
        ? ' (1 Cama Queen / Suite)'
        : listing.maxGuests <= 4
          ? ' (2 Hab / 2 Baños)'
          : ' (3+ Hab / 3+ Baños)';

  const capacityLabel = `${listing.maxGuests} personas${capacityDetail}`;

  let stayEstimateBlock = '';
  if (listing.requestedDates && listing.requestedDates.nights > 0) {
    const nights = listing.requestedDates.nights;
    const totalUsd = listing.pricePerNight * nights;
    const deposit20 = Math.round(totalUsd * 0.2 * 100) / 100;
    const balance80 = Math.round((totalUsd - deposit20) * 100) / 100;
    stayEstimateBlock =
      `📅 *Fechas disponibles:* ${listing.requestedDates.label}\n` +
      `💰 *Total estimado (${nights} ${nights === 1 ? 'noche' : 'noches'}):* $${totalUsd} USD\n` +
      `   • Anticipo 20% para reservar: *$${deposit20} USD*\n` +
      `   • Saldo 80% al llegar: *$${balance80} USD*\n`;
  }

  const text =
    `🎯 *Esta es la propiedad disponible que coincide con tu búsqueda:*\n\n` +
    fallbackNotice +
    `🏡 *${listing.title}*\n` +
    `💵 *$${listing.pricePerNight} USD / noche*\n` +
    stayEstimateBlock +
    `📍 *Sector:* ${listing.location}\n` +
    `👥 *Capacidad:* ${capacityLabel}\n\n` +
    `✨ *Comodidades:*\n` +
    `${amenitiesText}\n\n` +
    `🔗 *Ver galería completa en web:*\n` +
    `👉 ${listing.url}\n\n` +
    `────────────────────\n` +
    `¿Cómo deseas continuar?\n` +
    `1️⃣ 🚀 *Reservar Ahora (Anticipo 20%)*\n` +
    `2️⃣ 🔄 *Nueva Consulta en Lechería*\n` +
    `3️⃣ 👤 *Hablar con un Asesor*\n` +
    `0️⃣ 🏠 *Menú Principal*\n\n` +
    `_Responde con el número (1, 2, 3 o 0)_`;

  // Obtener configuración interactiva (botones nativos WhatsApp / sendList)
  const interactiveConfig = buildStep4ResultInteractive(hasMoreOptions);

  return {
    nextStep: 'STEP_4_RESULT_AND_URL',
    textMessage: text,
    mediaUrl: coverImage,
    interactive: interactiveConfig,
  };
}

/**
 * Construye la Ficha de Consulta de Reserva Existente.
 */
export function buildBookingCardResponse(booking: BookingLookupResult): BotStepResponse {
  if (!booking.found) {
    return {
      nextStep: 'LOOKUP_BOOKING',
      textMessage:
        `❌ *No se encontró la reserva solicitada.*\n\n` +
        `No se encontró ninguna reserva activa asociada a ese código para este número de teléfono.\n\n` +
        `📩 *¿Dónde encontrar tu código?*\n` +
        `• Te lo enviamos a tu *correo electrónico* al concretar tu reserva.\n` +
        `• También puedes consultarlo en la web dentro de tu cuenta en la sección *Mis Viajes*.\n\n` +
        `💡 _Escribe tu código nuevamente, responde 'ASESOR' para atención personalizada, o '0' para Menú._`,
    };
  }

  const statusLabel =
    booking.status === 'CONFIRMED'
      ? '🟢 *Confirmada* (Anticipo 20% en Custodia Segura)'
      : booking.status === 'PENDING_PAYMENT'
        ? '🟡 *Pendiente de Pago*'
        : booking.status === 'COMPLETED'
          ? '🔵 *Completada*'
          : `⚪ *${booking.status}*`;

  const text =
    `📄 *Consulta de Reserva VeneStay*\n\n` +
    `• *Código:* ${booking.displayCode}\n` +
    `• *Estado:* ${statusLabel}\n` +
    `• *Alojamiento:* ${booking.listingTitle}\n` +
    `• *Fechas:* ${booking.startDate} ➔ ${booking.endDate}\n` +
    `• *Anfitrión:* ${booking.hostName} (${booking.hostPhone})\n` +
    `• 📍 *Ubicación GPS:* ${booking.locationUrl}\n\n` +
    `💰 *Detalle Financiero:*\n` +
    `• Anticipo 20% (Custodia): $${booking.paidAmount?.toFixed(2)} USD\n` +
    `• Saldo 80% (Check-in): $${booking.remainingAmount?.toFixed(2)} USD\n\n` +
    `────────────────────\n` +
    `¿Qué deseas hacer a continuación?\n` +
    `1️⃣ 🏖️ *Buscar Hospedaje*\n` +
    `2️⃣ 👤 *Hablar con un Asesor*\n` +
    `3️⃣ 🏠 *Menú Principal*`;

  return {
    nextStep: 'MAIN_MENU',
    textMessage: text,
  };
}

