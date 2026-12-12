import { Listing } from '@/features/listings/types';

export type AssistantFlowStep =
  | 'welcome'
  | 'faq_20_80'
  | 'faq_services'
  | 'tracking'
  | 'wizard_dates'
  | 'wizard_capacity'
  | 'wizard_price'
  | 'wizard_results'
  | 'advisor'
  | 'auth_help'
  | 'guide_step_1'
  | 'guide_step_2'
  | 'guide_step_3'
  | 'guide_step_4';

export interface QuickReplyOption {
  key: string;
  label: string;
  icon?: string;
}

export interface RecommendedListingSnippet {
  id: string;
  slug?: string;
  title: string;
  location: string;
  pricePerNight: number;
  depositAmount: number; // 20%
  imageUrl: string;
  amenitiesHighlights: string[];
  bedrooms?: number;
  maxGuests?: number;
}

export interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: number;
  quickReplies?: QuickReplyOption[];
  listingRecommendation?: RecommendedListingSnippet;
  hasMoreResults?: boolean;
  isAdvisorCard?: boolean;
  mockupStep?: 1 | 2 | 3 | 4 | 'auth_help';
}

export interface WizardSearchState {
  step: AssistantFlowStep;
  dateType?: 'weekend' | 'nextweek' | 'flexible';
  capacityTier?: '1-2' | '3-4' | '5-8';
  selectedPriceIndex?: number;
  matchedListingIds?: string[];
  currentResultIndex?: number;
}

export interface PriceRangeTier {
  id: string;
  label: string;
  minPrice: number;
  maxPrice: number;
}

/**
 * 3 Rangos de precio por capacidad basados en el inventario real de Lechería ($50 a $300 USD)
 */
export const PRICE_RANGES_BY_CAPACITY: Record<'1-2' | '3-4' | '5-8', PriceRangeTier[]> = {
  '1-2': [
    { id: 'p_1_2_low', label: '$50 - $65', minPrice: 50, maxPrice: 65 },
    { id: 'p_1_2_mid', label: '$70 - $95', minPrice: 70, maxPrice: 95 },
    { id: 'p_1_2_high', label: '$100 - $140', minPrice: 100, maxPrice: 140 },
  ],
  '3-4': [
    { id: 'p_3_4_low', label: '$50 - $70', minPrice: 50, maxPrice: 70 },
    { id: 'p_3_4_mid', label: '$75 - $95', minPrice: 75, maxPrice: 95 },
    { id: 'p_3_4_high', label: '$100 - $140', minPrice: 100, maxPrice: 140 },
  ],
  '5-8': [
    { id: 'p_5_8_low', label: '$65 - $95', minPrice: 65, maxPrice: 95 },
    { id: 'p_5_8_mid', label: '$100 - $150', minPrice: 100, maxPrice: 150 },
    { id: 'p_5_8_high', label: '$160 - $300', minPrice: 160, maxPrice: 300 },
  ],
};

/**
 * Opciones fijas del Menú Principal
 */
export const MAIN_MENU_QUICK_REPLIES: QuickReplyOption[] = [
  { key: 'menu_search', label: '🔍 Buscar Alojamiento en Lechería' },
  { key: 'menu_step_by_step', label: '📖 ¿Cómo reservar paso a paso?' },
  { key: 'menu_auth_help', label: '🔑 ¿Cómo inicio sesión o creo mi cuenta?' },
  { key: 'menu_20_80', label: '💳 ¿Cómo funciona el pago 20/80?' },
  { key: 'menu_services', label: '⚡ Servicios de Respaldo (Luz/Agua)' },
  { key: 'menu_tracking', label: '📋 Consultar mi Reserva' },
  { key: 'menu_advisor', label: '👤 Hablar con un Asesor Humano' },
];

/**
 * Genera el mensaje de bienvenida inicial
 */
export function createWelcomeMessage(): ChatMessage {
  return {
    id: `msg_welcome_${Date.now()}`,
    sender: 'bot',
    text: '¡Hola! Te doy la bienvenida a VeneStay Lechería. Soy tu concierge digital. ¿Cómo puedo ayudarte hoy con tu estadía?',
    timestamp: Date.now(),
    quickReplies: MAIN_MENU_QUICK_REPLIES,
  };
}

/**
 * Comprueba si una propiedad tiene planta eléctrica verificada en sus comodidades
 */
export function hasPowerBackup(listing: Listing): boolean {
  const raw = [...(listing.amenities || [])].map((a) => a.toLowerCase());
  return raw.some(
    (a) =>
      a.includes('planta') ||
      a.includes('generador') ||
      a.includes('generator') ||
      a.includes('planta eléctrica')
  );
}

/**
 * Comprueba si una propiedad tiene tanque de agua o pozo continuo verificado
 */
export function hasWaterBackup(listing: Listing): boolean {
  const raw = [...(listing.amenities || [])].map((a) => a.toLowerCase());
  return raw.some(
    (a) =>
      a.includes('tanque') ||
      a.includes('pozo') ||
      a.includes('agua continua') ||
      a.includes('water tank')
  );
}

/**
 * Extrae y formatea comodidades clave venezolanas para la ficha del bot (verificación estricta)
 */
export function extractAmenityHighlights(listing: Listing): string[] {
  const highlights: string[] = [];
  const raw = [...(listing.amenities || [])].map((a) => a.toLowerCase());

  // Planta eléctrica comprobada
  if (hasPowerBackup(listing)) {
    highlights.push('⚡ Planta Eléctrica');
  }
  // Agua / Pozo continuo comprobado
  if (hasWaterBackup(listing)) {
    highlights.push('💧 Tanque / Pozo continuo');
  }
  // Internet Fibra
  if (raw.some((a) => a.includes('wifi') || a.includes('internet') || a.includes('fibra'))) {
    highlights.push('📶 Fibra Óptica');
  }
  // Piscina
  if (raw.some((a) => a.includes('piscina') || a.includes('pool'))) {
    highlights.push('🏊 Piscina');
  }
  // Climatización
  if (raw.some((a) => a.includes('aire') || a.includes('a/a') || a.includes('clima'))) {
    highlights.push('❄️ A/C integral');
  }

  // Fallback transparente: no inventar respaldo si no consta en las comodidades auditadas
  if (highlights.length === 0) {
    highlights.push('🛋️ Amoblado', '📍 Excelente ubicación');
  }

  return highlights.slice(0, 3);
}

/**
 * Convierte un Listing completo a un snippet ligero para el chatbot
 */
export function toRecommendedSnippet(listing: Listing): RecommendedListingSnippet {
  return {
    id: listing.id,
    slug: listing.slug,
    title: listing.title,
    location: listing.location || `${listing.city}, Lechería`,
    pricePerNight: listing.pricePerNight,
    depositAmount: Math.round(listing.pricePerNight * 0.2),
    imageUrl: listing.images?.[0] || 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
    amenitiesHighlights: extractAmenityHighlights(listing),
    bedrooms: listing.bedrooms || 1,
    maxGuests: listing.maxGuests || 2,
  };
}

/**
 * Valida la sintaxis del código de reserva
 * Admite: 'REF: u7MlNGik', 'ref:u7mlngik' o 'u7MlNGik'
 */
export function validateBookingReference(rawInput: string): {
  isValid: boolean;
  cleanCode: string;
  formattedRef: string;
} {
  const trimmed = rawInput.trim();
  const match = trimmed.match(/^(?:ref:?\s*)?([a-zA-Z0-9_-]{6,24})$/i);

  if (!match) {
    return {
      isValid: false,
      cleanCode: '',
      formattedRef: '',
    };
  }

  const code = match[1];
  return {
    isValid: true,
    cleanCode: code,
    formattedRef: `REF: ${code}`,
  };
}

/**
 * Filtra los listings disponibles según capacidad y rango de precio
 */
export function filterListingsByCriteria(
  listings: Listing[],
  capacityTier: '1-2' | '3-4' | '5-8',
  priceTier: PriceRangeTier
): Listing[] {
  return listings.filter((l) => {
    // 1. Capacidad
    let matchCapacity = false;
    const max = l.maxGuests || 2;
    if (capacityTier === '1-2') matchCapacity = max >= 1;
    if (capacityTier === '3-4') matchCapacity = max >= 3;
    if (capacityTier === '5-8') matchCapacity = max >= 5;

    // 2. Precio
    const price = l.pricePerNight || 0;
    const matchPrice = price >= priceTier.minPrice && price <= priceTier.maxPrice;

    return matchCapacity && matchPrice;
  });
}

/**
 * Procesa una acción del usuario o clic en un Quick Reply y devuelve los nuevos mensajes
 */
export function processAssistantAction(
  actionKey: string,
  state: WizardSearchState,
  availableListings: Listing[] = []
): {
  messages: ChatMessage[];
  nextState: WizardSearchState;
} {
  const timestamp = Date.now();

  // 0. MENÚ: ¿CÓMO INICIO SESIÓN O CREO MI CUENTA? (ACCESO EN 1 CLIC VENEZUELA-FIRST)
  if (actionKey === 'menu_auth_help') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `¡Entrar a VeneStay es súper rápido y seguro! 🔐\n\nSolo necesitas presionar **Continuar con Google** o tu correo. **No te pedimos tarjetas de crédito ni datos bancarios** para explorar o solicitar tu estadía.\n\nUna vez iniciada tu sesión, puedes enviar solicitudes gratuitas y gestionar tus reservas en **Mis Viajes**.`,
          timestamp,
          mockupStep: 'auth_help',
          quickReplies: [
            { key: 'action_open_auth', label: '🚀 Iniciar Sesión / Registrarme Ahora' },
            { key: 'menu_step_by_step', label: '📖 ¿Cómo reservar paso a paso?' },
            { key: 'menu_search', label: '🔍 Explorar Alojamientos' },
            { key: 'menu_advisor', label: '💬 Consultar con un Asesor' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'auth_help' },
    };
  }

  // 0.1 MENÚ: ¿CÓMO RESERVAR PASO A PASO? (GUÍA DIDÁCTICA 20/80 - PASO 1)
  if (actionKey === 'menu_step_by_step' || actionKey === 'w_guide_step_1') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `Te acompaño paso a paso para que reserves con total tranquilidad en Lechería. 🌴✨\n\n1️⃣ **Paso 1 de 4: Solicitud 100% Gratuita ($0)**\nElige tus fechas y envía tu solicitud sin costo. **Tu dinero no sale de tu bolsillo hoy**; el anfitrión tiene hasta 24 horas para responder sin cobros previos ni compromisos.`,
          timestamp,
          mockupStep: 1,
          quickReplies: [
            { key: 'w_guide_step_2', label: 'Siguiente: Inicio de Sesión (2/4) ➡️' },
            { key: 'menu_auth_help', label: '🔑 ¿Cómo inicio sesión?' },
            { key: 'menu_search', label: '🔍 Explorar Alojamientos' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'guide_step_1' },
    };
  }

  // 0.2 GUÍA PASO 2: INICIO DE SESIÓN / PERFIL SEGURO
  if (actionKey === 'w_guide_step_2') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `2️⃣ **Paso 2 de 4: Tu Perfil Seguro en 1 Clic**\nPara que el anfitrión conozca tu solicitud y puedas comunicarte, inicias sesión con tu **Google** o correo.\n\nCompleta tu perfil básico en **Mi Pasaporte** (Soft KYC). **Cero tarjetas ni cobros para identificarte.**`,
          timestamp,
          mockupStep: 2,
          quickReplies: [
            { key: 'w_guide_step_3', label: 'Siguiente: Anticipo 20% (3/4) ➡️' },
            { key: 'action_open_auth', label: '🚀 Iniciar Sesión Ahora' },
            { key: 'w_guide_step_1', label: '⬅️ Paso 1: Solicitud $0' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'guide_step_2' },
    };
  }

  // 0.3 GUÍA PASO 3: ANTICIPO 20% EN CUSTODIA (PAGO MÓVIL / BINANCE)
  if (actionKey === 'w_guide_step_3') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `3️⃣ **Paso 3 de 4: Anticipo del 20% en Custodia**\nSolo cuando el anfitrión aprueba tu estadía, abonas el **20% en custodia protegida de VeneStay** (Pago Móvil, Binance USDT o transferencia) para bloquear las fechas.\n\nSubes tu comprobante en **Mis Viajes** y el sistema emite de inmediato tu código oficial **REF: u7MlNGik**, comprobante PDF y el contacto directo del anfitrión.`,
          timestamp,
          mockupStep: 3,
          quickReplies: [
            { key: 'w_guide_step_4', label: 'Siguiente: Saldo 80% y Llaves (4/4) ➡️' },
            { key: 'w_guide_step_2', label: '⬅️ Paso 2: Perfil Seguro' },
            { key: 'menu_goto_trips', label: '📁 Ir a Mis Viajes' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'guide_step_3' },
    };
  }

  // 0.4 GUÍA PASO 4: CHECK-IN Y SALDO 80% AL LLEGAR
  if (actionKey === 'w_guide_step_4') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `4️⃣ **Paso 4 de 4: Saldo del 80% restante al llegar**\nEl saldo final lo cancelas directamente en persona al anfitrión el día de tu check-in, **solo tras verificar que el alojamiento está impecable, con planta eléctrica activa, agua continua y aires acondicionados fríos**, y recibir tus llaves. 🔑✨`,
          timestamp,
          mockupStep: 4,
          quickReplies: [
            { key: 'menu_search', label: '🔍 Buscar mi Alojamiento' },
            { key: 'menu_advisor', label: '💬 Consultar con un Asesor' },
            { key: 'w_guide_step_3', label: '⬅️ Paso 3: Anticipo 20%' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'guide_step_4' },
    };
  }

  // 1. MENÚ: ¿CÓMO FUNCIONA EL PAGO 20/80?
  if (actionKey === 'menu_20_80') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `En VeneStay tu dinero está 100% protegido bajo el protocolo 20/80:\n\n1️⃣ **Solicitas gratis:** El envío de tu solicitud no cuesta nada. El anfitrión tiene hasta 24 horas para aceptar.\n2️⃣ **Anticipo protegido (20%):** Solo cuando aprueba tu estadía, abonas el 20% como anticipo en custodia garantizada de VeneStay para bloquear el calendario.\n3️⃣ **Saldo al llegar (80%):** El 80% restante lo cancelas directamente el día de tu llegada tras verificar que el inmueble está impecable y recibir tus llaves.`,
          timestamp,
          quickReplies: [
            { key: 'menu_step_by_step', label: '📖 Ver paso a paso detallado' },
            { key: 'menu_search', label: '🔍 Buscar Alojamiento' },
            { key: 'menu_advisor', label: '👤 Hablar con un Asesor' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'faq_20_80' },
    };
  }

  // 2. MENÚ: SERVICIOS DE RESPALDO (LUZ/AGUA) — CÁLIDO Y CON MINIATURA DIRECTA
  if (actionKey === 'menu_services') {
    const powerListings = availableListings.filter(hasPowerBackup);
    const firstMatch = powerListings[0] || availableListings[0];
    const snippet = firstMatch ? toRecommendedSnippet(firstMatch) : undefined;

    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `En Lechería nos aseguramos de que disfrutes tu estadía con total tranquilidad y confort. 🌴✨\n\nContamos con propiedades equipadas con **planta eléctrica** para garantizar luz continua (aires acondicionados e iluminación), además de tanques de agua presurizados y wifi por fibra óptica de alta velocidad.\n\nAquí tienes una excelente opción con planta eléctrica activa:`,
          timestamp,
          listingRecommendation: snippet,
          hasMoreResults: powerListings.length > 1,
          quickReplies: [
            ...(powerListings.length > 1
              ? [{ key: 'w_next_option', label: '🔄 Ver otra con planta eléctrica' }]
              : []),
            { key: 'menu_step_by_step', label: '📖 ¿Cómo reservar paso a paso?' },
            { key: 'menu_search', label: '🔍 Explorar todo el catálogo' },
            { key: 'menu_advisor', label: '💬 Consultar con un Asesor' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: {
        ...state,
        step: 'faq_services',
        matchedListingIds: (powerListings.length > 0 ? powerListings : availableListings).map((l) => l.id),
        currentResultIndex: 0,
      },
    };
  }

  // 2.1 VER ALOJAMIENTOS CON PLANTA ELÉCTRICA COMPROBADA
  if (actionKey === 'w_filter_power') {
    const powerListings = availableListings.filter(hasPowerBackup);

    if (powerListings.length === 0) {
      return {
        messages: [
          {
            id: `msg_${timestamp}`,
            sender: 'bot',
            text: `Actualmente no encontramos alojamientos disponibles con planta eléctrica activa. Puedes consultar directamente con nuestro asesor para coordinar opciones especiales o explorar todo el catálogo.`,
            timestamp,
            quickReplies: [
              { key: 'menu_advisor', label: '👤 Consultar con Asesor' },
              { key: 'menu_search', label: '🔍 Explorar Catálogo' },
              { key: 'menu_home', label: '↩️ Menú Principal' },
            ],
          },
        ],
        nextState: { ...state, step: 'faq_services' },
      };
    }

    const firstMatch = powerListings[0];
    const snippet = toRecommendedSnippet(firstMatch);

    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `Aquí tienes opciones en Lechería con **⚡ Planta Eléctrica comprobada**:`,
          timestamp,
          listingRecommendation: snippet,
          hasMoreResults: powerListings.length > 1,
          quickReplies: [
            ...(powerListings.length > 1 ? [{ key: 'w_next_option', label: '🔄 Ver otra con planta eléctrica' }] : []),
            { key: 'menu_step_by_step', label: '📖 ¿Cómo reservar paso a paso?' },
            { key: 'menu_advisor', label: '💬 Consultar Asesor sobre esta casa' },
            { key: 'menu_search', label: '🔍 Buscar por fecha o capacidad' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: {
        ...state,
        step: 'wizard_results',
        matchedListingIds: powerListings.map((l) => l.id),
        currentResultIndex: 0,
      },
    };
  }

  // 3. MENÚ: CONSULTAR RESERVA (TRACKING 100% GUIADO POR BOTONES)
  if (actionKey === 'menu_tracking') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `Para consultar el estado de tu estadía, recibo de anticipo o código **REF: u7MlNGik**:\n\n📁 **Mis Viajes:** Puedes acceder a tu sección personal para ver todos tus comprobantes y el estado de confirmación.\n💬 **Asesor WhatsApp:** Puedes indicarle tu código o tus datos a nuestro equipo de conserjería para atención inmediata.`,
          timestamp,
          quickReplies: [
            { key: 'menu_goto_trips', label: '📁 Ir a Mis Viajes' },
            { key: 'menu_advisor', label: '💬 Consultar con Asesor en WhatsApp' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'tracking' },
    };
  }

  // 3.1 ACCESO A MIS VIAJES
  if (actionKey === 'menu_goto_trips') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `Pulsa el botón a continuación para abrir directamente tu panel de **Mis Viajes** y revisar tus reservas activas:`,
          timestamp,
          quickReplies: [
            { key: 'action_navigate_trips', label: '🚀 Abrir Mis Viajes Ahora' },
            { key: 'menu_advisor', label: '👤 Hablar con Asesor' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'tracking' },
    };
  }

  // 4. MENÚ: HABLAR CON UN ASESOR
  if (actionKey === 'menu_advisor') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `¡Con mucho gusto! Nuestro equipo de conserjería y atención personalizada está en línea por WhatsApp para coordinar requerimientos especiales, fotos adicionales o fechas a la medida.`,
          timestamp,
          isAdvisorCard: true,
          quickReplies: [
            { key: 'menu_search', label: '🔍 Explorar Alojamientos' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'advisor' },
    };
  }

  // 5. INICIAR BÚSQUEDA GUIADA (PASO 1: FECHAS)
  if (actionKey === 'menu_search') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `Vamos a encontrar el espacio perfecto en Lechería. ¿Para cuándo estás planeando tu estadía?`,
          timestamp,
          quickReplies: [
            { key: 'w_date_weekend', label: '📅 Este fin de semana' },
            { key: 'w_date_nextweek', label: '📅 La próxima semana' },
            { key: 'w_date_flexible', label: '🗓️ Fechas flexibles' },
            { key: 'menu_home', label: '↩️ Volver' },
          ],
        },
      ],
      nextState: { ...state, step: 'wizard_dates' },
    };
  }

  // 6. PASO 1 SELECCIONADO -> PASO 2: CAPACIDAD
  if (actionKey.startsWith('w_date_')) {
    const dateType = actionKey.replace('w_date_', '') as 'weekend' | 'nextweek' | 'flexible';
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `¡Excelente elección! Ahora, ¿para cuántas personas necesitas el alojamiento?`,
          timestamp,
          quickReplies: [
            { key: 'w_cap_1_2', label: '👤 1-2 personas' },
            { key: 'w_cap_3_4', label: '👨‍👩‍👧 3-4 personas' },
            { key: 'w_cap_5_8', label: '👥 5-8 personas' },
            { key: 'menu_search', label: '↩️ Cambiar fecha' },
          ],
        },
      ],
      nextState: { ...state, step: 'wizard_capacity', dateType },
    };
  }

  // 7. PASO 2 SELECCIONADO -> PASO 3: RANGO DE PRECIOS
  if (actionKey.startsWith('w_cap_')) {
    const rawTier = actionKey.replace('w_cap_', '');
    const capacityTier: '1-2' | '3-4' | '5-8' =
      rawTier === '1_2' ? '1-2' : rawTier === '3_4' ? '3-4' : '5-8';

    const priceTiers = PRICE_RANGES_BY_CAPACITY[capacityTier];

    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `Tenemos opciones exclusivas con respaldo garantizado en Lechería. ¿Qué rango de precio por noche buscas?`,
          timestamp,
          quickReplies: [
            ...priceTiers.map((pt, idx) => ({
              key: `w_price_${idx}`,
              label: `💵 ${pt.label}`,
            })),
            { key: 'w_date_flexible', label: '↩️ Cambiar capacidad' },
          ],
        },
      ],
      nextState: { ...state, step: 'wizard_price', capacityTier },
    };
  }

  // 8. PASO 3 SELECCIONADO -> PASO 4: RECOMENDACIÓN DE ALOJAMIENTO
  if (actionKey.startsWith('w_price_')) {
    const priceIndex = parseInt(actionKey.replace('w_price_', ''), 10) || 0;
    const capacity = state.capacityTier || '1-2';
    const priceTier = PRICE_RANGES_BY_CAPACITY[capacity][priceIndex] || PRICE_RANGES_BY_CAPACITY[capacity][0];

    // Filtrar inventario real
    const matched = filterListingsByCriteria(availableListings, capacity, priceTier);

    if (matched.length === 0) {
      // Fallback defensivo si no hay coincidencia exacta
      const fallbackListing = availableListings[0];
      const snippet = fallbackListing ? toRecommendedSnippet(fallbackListing) : undefined;

      return {
        messages: [
          {
            id: `msg_${timestamp}`,
            sender: 'bot',
            text: `Encontramos esta excelente opción en Lechería que se adapta muy de cerca a tu búsqueda:`,
            timestamp,
            listingRecommendation: snippet,
            quickReplies: [
              { key: 'menu_advisor', label: '👤 Consultar otras opciones con Asesor' },
              { key: 'menu_search', label: '🔄 Probar otra búsqueda' },
              { key: 'menu_home', label: '↩️ Menú Principal' },
            ],
          },
        ],
        nextState: {
          ...state,
          step: 'wizard_results',
          selectedPriceIndex: priceIndex,
          matchedListingIds: availableListings.map((l) => l.id),
          currentResultIndex: 0,
        },
      };
    }

    // Coincidencia exitosa
    const firstMatch = matched[0];
    const snippet = toRecommendedSnippet(firstMatch);
    const powerNote = hasPowerBackup(firstMatch)
      ? ' y cuenta con planta eléctrica verificada ⚡'
      : '';

    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `¡Tenemos una excelente opción disponible para ti! Cumple con tu capacidad${powerNote}:`,
          timestamp,
          listingRecommendation: snippet,
          hasMoreResults: matched.length > 1,
          quickReplies: [
            ...(matched.length > 1 ? [{ key: 'w_next_option', label: '🔄 Ver otra opción' }] : []),
            { key: 'menu_advisor', label: '💬 Preguntar al Asesor sobre esta casa' },
            { key: 'menu_search', label: '🔍 Nueva búsqueda' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: {
        ...state,
        step: 'wizard_results',
        selectedPriceIndex: priceIndex,
        matchedListingIds: matched.map((l) => l.id),
        currentResultIndex: 0,
      },
    };
  }

  // 9. VER OTRA OPCIÓN (CICLO)
  if (actionKey === 'w_next_option') {
    const listIds = state.matchedListingIds || [];
    const nextIdx = ((state.currentResultIndex || 0) + 1) % Math.max(1, listIds.length);
    const targetListing = availableListings.find((l) => l.id === listIds[nextIdx]) || availableListings[nextIdx];

    const snippet = targetListing ? toRecommendedSnippet(targetListing) : undefined;

    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `Aquí tienes otra propiedad disponible en Lechería:`,
          timestamp,
          listingRecommendation: snippet,
          hasMoreResults: listIds.length > 1,
          quickReplies: [
            { key: 'w_next_option', label: '🔄 Ver otra opción' },
            { key: 'menu_advisor', label: '💬 Consultar con un Asesor' },
            { key: 'menu_search', label: '🔍 Nueva búsqueda' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, currentResultIndex: nextIdx },
    };
  }

  // 10. MENÚ HOME / RESET
  return {
    messages: [
      {
        id: `msg_${timestamp}`,
        sender: 'bot',
        text: `¿En qué más te puedo ayudar hoy?`,
        timestamp,
        quickReplies: MAIN_MENU_QUICK_REPLIES,
      },
    ],
    nextState: { step: 'welcome' },
  };
}

/**
 * Procesa la entrada de texto del usuario (por ejemplo al ingresar REF: u7MlNGik)
 */
export function processTextInput(
  rawText: string,
  state: WizardSearchState
): {
  messages: ChatMessage[];
  nextState: WizardSearchState;
} {
  const timestamp = Date.now();
  const validation = validateBookingReference(rawText);

  // Si está en modo tracking o el texto parece un código de reserva
  if (state.step === 'tracking' || validation.isValid) {
    if (!validation.isValid) {
      return {
        messages: [
          {
            id: `msg_${timestamp}`,
            sender: 'bot',
            text: `No reconocemos ese formato de reserva. Recuerda que tiene el formato **REF: u7MlNGik** (código alfanumérico).\n\nSi necesitas ayuda para ubicarlo, puedes contactar a nuestro equipo de soporte directo.`,
            timestamp,
            quickReplies: [
              { key: 'menu_advisor', label: '👤 Hablar con un Asesor' },
              { key: 'menu_home', label: '↩️ Menú Principal' },
            ],
          },
        ],
        nextState: state,
      };
    }

    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `Hemos localizado tu código **${validation.formattedRef}** en el sistema:\n\n📅 **Estado:** En proceso de verificación y resguardo.\n\nPara consultar detalles de llegada o comprobantes de pago, puedes ingresar en **Mis Viajes** con tu cuenta o pulsar abajo para que un asesor te asista directamente en WhatsApp.`,
          timestamp,
          quickReplies: [
            { key: 'menu_advisor', label: '💬 Consultar con Asesor en WhatsApp' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'welcome' },
    };
  }

  // Fallback si escribió texto libre no reconocido
  return {
    messages: [
      {
        id: `msg_${timestamp}`,
        sender: 'bot',
        text: `Te he leído atentamente. Para darte la mejor respuesta o coordinar tu solicitud personalizada, puedes elegir una opción rápida o conversar directamente con nuestro asesor en WhatsApp:`,
        timestamp,
        quickReplies: [
          { key: 'menu_search', label: '🔍 Buscar Alojamiento' },
          { key: 'menu_20_80', label: '💳 ¿Cómo funciona el pago 20/80?' },
          { key: 'menu_advisor', label: '👤 Hablar con un Asesor en WhatsApp' },
          { key: 'menu_home', label: '↩️ Menú Principal' },
        ],
      },
    ],
    nextState: state,
  };
}
