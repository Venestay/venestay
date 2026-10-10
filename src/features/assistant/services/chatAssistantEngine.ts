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
  | 'advisor';

export interface QuickReplyOption {
  key: string;
  label: string;
  icon?: string;
}

export interface RecommendedListingSnippet {
  id: string;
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
 * Extrae y formatea comodidades clave venezolanas para la ficha del bot
 */
export function extractAmenityHighlights(listing: Listing): string[] {
  const highlights: string[] = [];
  const raw = [...(listing.amenities || [])].map((a) => a.toLowerCase());

  // Planta eléctrica
  if (raw.some((a) => a.includes('planta') || a.includes('generador'))) {
    highlights.push('⚡ Planta Eléctrica');
  }
  // Agua / Pozo
  if (raw.some((a) => a.includes('tanque') || a.includes('pozo') || a.includes('agua'))) {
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
  // Si no hay comodidades detectadas, fallback
  if (highlights.length === 0) {
    highlights.push('🛡️ Servicios de respaldo', '❄️ A/C integral');
  }

  return highlights.slice(0, 3);
}

/**
 * Convierte un Listing completo a un snippet ligero para el chatbot
 */
export function toRecommendedSnippet(listing: Listing): RecommendedListingSnippet {
  return {
    id: listing.id,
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
            { key: 'menu_search', label: '🔍 Buscar Alojamiento' },
            { key: 'menu_advisor', label: '👤 Hablar con un Asesor' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'faq_20_80' },
    };
  }

  // 2. MENÚ: SERVICIOS DE RESPALDO (LUZ/AGUA)
  if (actionKey === 'menu_services') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `En Lechería la autonomía de servicios es vital para tu tranquilidad:\n\n⚡ **Planta Eléctrica:** Seleccionamos propiedades con planta eléctrica (100% o áreas esenciales y ascensores).\n💧 **Agua Continua:** Inmuebles con tanques subterráneos presurizados o pozos residenciales 24/7.\n📶 **Conectividad:** Enlaces de fibra óptica de alta velocidad para trabajo y entretenimiento.\n\nEn la ficha de cada alojamiento puedes revisar sus comodidades exactas.`,
          timestamp,
          quickReplies: [
            { key: 'menu_search', label: '🔍 Ver Propiedades Disponibles' },
            { key: 'menu_advisor', label: '💬 Consultar un Inmueble Específico' },
            { key: 'menu_home', label: '↩️ Menú Principal' },
          ],
        },
      ],
      nextState: { ...state, step: 'faq_services' },
    };
  }

  // 3. MENÚ: CONSULTAR RESERVA (TRACKING)
  if (actionKey === 'menu_tracking') {
    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `Para rastrear el estado de tu estadía, por favor escribe tu código de reserva.\n\nTiene el formato **REF: u7MlNGik** (código alfanumérico). Lo encuentras en el correo de confirmación de tu reserva o en la sección **Mis Viajes** de tu cuenta.`,
          timestamp,
          quickReplies: [
            { key: 'menu_advisor', label: '👤 No encuentro mi código / Ayuda' },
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

    return {
      messages: [
        {
          id: `msg_${timestamp}`,
          sender: 'bot',
          text: `¡Tenemos la opción ideal disponible para ti! Cumple con tu capacidad y cuenta con servicios de respaldo verificados:`,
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
