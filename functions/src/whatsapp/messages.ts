import { ListingSearchResult, BookingLookupResult, BotStepResponse } from './types';
import { buildStep4ResultInteractive } from './interactive';

/**
 * Detecta las amenidades y genera los badges de confianza de infraestructura venezolana.
 */
export function formatAmenityBadges(amenities: string[]): string {
  const badges: string[] = [];
  const lower = amenities.map((a) => a.toLowerCase());

  // Planta eléctrica
  if (
    lower.some(
      (a) =>
        a.includes('planta') ||
        a.includes('generador') ||
        a.includes('power') ||
        a.includes('electric')
    )
  ) {
    badges.push('⚡ *Planta Eléctrica 100%* (Cero apagones)');
  } else {
    badges.push('⚡ *Respaldo Eléctrico*');
  }

  // Pozo de agua
  if (
    lower.some(
      (a) =>
        a.includes('pozo') ||
        a.includes('tanque') ||
        a.includes('agua') ||
        a.includes('water')
    )
  ) {
    badges.push('💧 *Pozo de Agua Profundo* (Suministro continuo 24/7)');
  } else {
    badges.push('💧 *Tanque de Agua de Gran Capacidad*');
  }

  // Internet / Fibra
  if (
    lower.some(
      (a) =>
        a.includes('fibra') ||
        a.includes('wifi') ||
        a.includes('internet') ||
        a.includes('starlink')
    )
  ) {
    badges.push('📶 *Internet Fibra Óptica de Alta Velocidad*');
  }

  return badges.map((b) => `• ${b}`).join('\n');
}

/**
 * Construye la Ficha Enriquecida para entregar la propiedad y el Deep Link con UTM.
 */
export function buildListingCardResponse(listing: ListingSearchResult): BotStepResponse {
  const badgesText = formatAmenityBadges(listing.amenities);
  const coverImage = listing.images && listing.images.length > 0 ? listing.images[0] : undefined;

  const fallbackNotice = listing.isFallback
    ? `_💡 Nota: No encontramos coincidencia exacta para esas fechas/rango, pero esta opción cercana es ideal:_\n\n`
    : '';

  const capacityLabel =
    listing.maxGuests <= 2
      ? '1 a 2 personas (1 Cama Queen / Suite)'
      : listing.maxGuests <= 4
        ? '3 a 4 personas (2 Hab / 2 Baños)'
        : '5 a 8 personas (3+ Hab / 3+ Baños)';

  const text =
    `🎯 *Esta es la propiedad disponible que coincide con tu búsqueda:*\n\n` +
    fallbackNotice +
    `🏡 *${listing.title}*\n` +
    `💵 *$${listing.pricePerNight} USD / noche* _\u0028Tasa Oficial BCV\u0029_\n` +
    `📍 *Sector:* ${listing.location}\n` +
    `👥 *Capacidad:* ${capacityLabel}\n` +
    `⭐ *Calificación:* ${listing.rating ? listing.rating.toFixed(1) : '4.9'} ⭐ (${listing.reviewsCount || 19} reseñas)\n\n` +
    `🛡️ *Garantías VeneStay Incluidas:*\n` +
    `${badgesText}\n\n` +
    `🔗 *Enlace directo a la propiedad:*\n` +
    `👉 ${listing.url}\n\n` +
    `💡 _Puedes abrir el enlace para ver todas las fotos, disponibilidad en calendario y pagar el anticipo del 20% mediante Pago Móvil o USDT._`;

  // Obtener configuración interactiva (botones nativos WhatsApp)
  const interactiveConfig = buildStep4ResultInteractive();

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
      nextStep: 'MAIN_MENU',
      textMessage:
        `❌ ${booking.message || 'No se encontró la reserva solicitada.'}\n\n` +
        `_Verifica que estés escribiendo desde el mismo número de teléfono con el que realizaste la reserva._\n\n` +
        `Escribe *0* o *MENU* para volver al inicio.`,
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
    `1️⃣ 🏖️ *Buscar Otro Hospedaje*\n` +
    `2️⃣ 🏠 *Menú Principal*`;

  return {
    nextStep: 'MAIN_MENU',
    textMessage: text,
  };
}

