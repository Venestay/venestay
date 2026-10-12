import { describe, it, expect } from 'vitest';
import {
  createWelcomeMessage,
  PRICE_RANGES_BY_CAPACITY,
  validateBookingReference,
  filterListingsByCriteria,
  processAssistantAction,
  processTextInput,
  extractAmenityHighlights,
  hasPowerBackup,
  hasWaterBackup,
  toRecommendedSnippet,
  WizardSearchState,
} from '../chatAssistantEngine';
import { Listing } from '@/features/listings/types';

describe('SPEC-FLOATING-ASSISTANT-WEB-001 — Chat Assistant Engine (Fase 1)', () => {
  const mockListings: Listing[] = [
    {
      id: 'listing-1',
      title: 'Apto Vista al Mar Lechería',
      description: 'Hermoso apartamento',
      city: 'Lechería',
      location: 'Playa Mansa, Lechería',
      pricePerNight: 60,
      rating: 4.9,
      reviewsCount: 12,
      images: ['https://example.com/photo1.jpg'],
      amenities: ['Planta eléctrica 100%', 'Tanque de agua subterráneo', 'WiFi fibra óptica', 'Piscina'],
      maxGuests: 2,
      bedrooms: 1,
      beds: 1,
      baths: 1,
      hostName: 'Carlos',
      hostAvatar: '',
      hostId: 'host-1',
      isVerified: true,
      isPetFriendly: false,
    },
    {
      id: 'listing-2',
      title: 'Villa Náutica Canales',
      description: 'Villa de lujo',
      city: 'Lechería',
      location: 'Canales, Lechería',
      pricePerNight: 200,
      rating: 5.0,
      reviewsCount: 8,
      images: ['https://example.com/photo2.jpg'],
      amenities: ['Generador eléctrico total', 'Pozo de agua dulce', 'Internet satelital', 'Piscina privada'],
      maxGuests: 6,
      bedrooms: 3,
      beds: 4,
      baths: 3,
      hostName: 'María',
      hostAvatar: '',
      hostId: 'host-2',
      isVerified: true,
      isPetFriendly: true,
    },
    {
      id: 'listing-3',
      title: 'Penthouse Marina del Rey',
      description: 'Penthouse espacioso',
      city: 'Lechería',
      location: 'Marina del Rey, Lechería',
      pricePerNight: 85,
      rating: 4.8,
      reviewsCount: 15,
      images: ['https://example.com/photo3.jpg'],
      amenities: ['Tanque de agua continuo', 'WiFi de alta velocidad', 'Piscina'],
      maxGuests: 4,
      bedrooms: 2,
      beds: 2,
      baths: 2,
      hostName: 'Luis',
      hostAvatar: '',
      hostId: 'host-3',
      isVerified: true,
      isPetFriendly: false,
    },
  ];

  describe('createWelcomeMessage', () => {
    it('debe generar el saludo con 7 opciones en el menú principal', () => {
      const msg = createWelcomeMessage();
      expect(msg.sender).toBe('bot');
      expect(msg.quickReplies?.length).toBe(7);
      const keys = msg.quickReplies?.map((q) => q.key);
      expect(keys).toContain('menu_search');
      expect(keys).toContain('menu_step_by_step');
      expect(keys).toContain('menu_auth_help');
      expect(keys).toContain('menu_20_80');
      expect(keys).toContain('menu_services');
      expect(keys).toContain('menu_tracking');
      expect(keys).toContain('menu_advisor');
    });
  });

  describe('PRICE_RANGES_BY_CAPACITY', () => {
    it('debe tener 3 rangos por cada una de las 3 capacidades entre $50 y $300', () => {
      expect(PRICE_RANGES_BY_CAPACITY['1-2'].length).toBe(3);
      expect(PRICE_RANGES_BY_CAPACITY['3-4'].length).toBe(3);
      expect(PRICE_RANGES_BY_CAPACITY['5-8'].length).toBe(3);

      // 1-2
      expect(PRICE_RANGES_BY_CAPACITY['1-2'][0].minPrice).toBe(50);
      expect(PRICE_RANGES_BY_CAPACITY['1-2'][0].maxPrice).toBe(65);

      // 5-8 rango superior
      expect(PRICE_RANGES_BY_CAPACITY['5-8'][2].maxPrice).toBe(300);
    });
  });

  describe('validateBookingReference', () => {
    it('valida correctamente el formato REF: u7MlNGik', () => {
      const res = validateBookingReference('REF: u7MlNGik');
      expect(res.isValid).toBe(true);
      expect(res.cleanCode).toBe('u7MlNGik');
      expect(res.formattedRef).toBe('REF: u7MlNGik');
    });

    it('acepta códigos con ref: en minúsculas y sin espacio', () => {
      const res = validateBookingReference('ref:u7mlngik');
      expect(res.isValid).toBe(true);
      expect(res.cleanCode).toBe('u7mlngik');
      expect(res.formattedRef).toBe('REF: u7mlngik');
    });

    it('acepta el código alfanumérico sin prefijo REF:', () => {
      const res = validateBookingReference('u7MlNGik');
      expect(res.isValid).toBe(true);
      expect(res.cleanCode).toBe('u7MlNGik');
    });

    it('rechaza entradas vacías o demasiado cortas', () => {
      expect(validateBookingReference('').isValid).toBe(false);
      expect(validateBookingReference('abc').isValid).toBe(false);
      expect(validateBookingReference('REF: $$$$$$').isValid).toBe(false);
    });
  });

  describe('hasPowerBackup & hasWaterBackup (Comprobación Veraz)', () => {
    it('detecta correctamente propiedades con planta eléctrica verificada', () => {
      expect(hasPowerBackup(mockListings[0])).toBe(true); // Planta eléctrica 100%
      expect(hasPowerBackup(mockListings[1])).toBe(true); // Generador eléctrico total
      expect(hasPowerBackup(mockListings[2])).toBe(false); // No tiene planta
    });

    it('detecta correctamente propiedades con tanque de agua o pozo continuo', () => {
      expect(hasWaterBackup(mockListings[0])).toBe(true);
      expect(hasWaterBackup(mockListings[1])).toBe(true);
      expect(hasWaterBackup(mockListings[2])).toBe(true);
    });
  });

  describe('extractAmenityHighlights & toRecommendedSnippet', () => {
    it('detecta comodidades críticas de Lechería (planta, agua, fibra)', () => {
      const highlights = extractAmenityHighlights(mockListings[0]);
      expect(highlights.some((h) => h.includes('Planta Eléctrica'))).toBe(true);
      expect(highlights.some((h) => h.includes('Tanque / Pozo'))).toBe(true);
      expect(highlights.some((h) => h.includes('Fibra Óptica'))).toBe(true);
    });

    it('NO asigna planta eléctrica a propiedades que carecen de ella', () => {
      const highlights = extractAmenityHighlights(mockListings[2]);
      expect(highlights.some((h) => h.includes('Planta Eléctrica'))).toBe(false);
      expect(highlights.some((h) => h.includes('Tanque / Pozo'))).toBe(true);
    });

    it('calcula correctamente el depósito del 20% para el snippet', () => {
      const snippet = toRecommendedSnippet(mockListings[0]);
      expect(snippet.pricePerNight).toBe(60);
      expect(snippet.depositAmount).toBe(12); // 60 * 0.2
    });
  });

  describe('filterListingsByCriteria', () => {
    it('filtra propiedades que cumplan capacidad y precio', () => {
      const tier = PRICE_RANGES_BY_CAPACITY['1-2'][0]; // $50 - $65
      const matches = filterListingsByCriteria(mockListings, '1-2', tier);
      expect(matches.length).toBe(1);
      expect(matches[0].id).toBe('listing-1');
    });

    it('filtra villas de mayor capacidad y precio alto', () => {
      const tier = PRICE_RANGES_BY_CAPACITY['5-8'][2]; // $160 - $300
      const matches = filterListingsByCriteria(mockListings, '5-8', tier);
      expect(matches.length).toBe(1);
      expect(matches[0].id).toBe('listing-2');
    });
  });

  describe('processAssistantAction', () => {
    it('responde a menu_auth_help con acceso en 1 clic y opción de abrir modal', () => {
      const state: WizardSearchState = { step: 'welcome' };
      const { messages, nextState } = processAssistantAction('menu_auth_help', state, mockListings);

      expect(messages.length).toBe(1);
      expect(messages[0].mockupStep).toBe('auth_help');
      expect(messages[0].text).toContain('Google');
      expect(messages[0].text).toContain('No te pedimos tarjetas de crédito');
      expect(messages[0].quickReplies?.some((q) => q.key === 'action_open_auth')).toBe(true);
      expect(nextState.step).toBe('auth_help');
    });

    it('responde a menu_step_by_step iniciando el Paso 1 interactivo ($0 hoy)', () => {
      const state: WizardSearchState = { step: 'welcome' };
      const { messages, nextState } = processAssistantAction('menu_step_by_step', state, mockListings);

      expect(messages.length).toBe(1);
      expect(messages[0].mockupStep).toBe(1);
      expect(messages[0].text).toContain('Paso 1 de 4: Solicitud 100% Gratuita');
      expect(messages[0].text).toContain('Tu dinero no sale de tu bolsillo hoy');
      expect(messages[0].quickReplies?.some((q) => q.key === 'w_guide_step_2')).toBe(true);
      expect(nextState.step).toBe('guide_step_1');
    });

    it('navega secuencialmente a través de los 4 pasos interactivos de la guía', () => {
      let state: WizardSearchState = { step: 'guide_step_1' };

      // Paso 2: Perfil seguro en 1 clic
      let res = processAssistantAction('w_guide_step_2', state, mockListings);
      expect(res.messages[0].mockupStep).toBe(2);
      expect(res.messages[0].text).toContain('Mi Pasaporte');
      expect(res.messages[0].text).toContain('Cero tarjetas ni cobros para identificarte');
      expect(res.nextState.step).toBe('guide_step_2');
      state = res.nextState;

      // Paso 3: Anticipo 20% en custodia y REF
      res = processAssistantAction('w_guide_step_3', state, mockListings);
      expect(res.messages[0].mockupStep).toBe(3);
      expect(res.messages[0].text).toContain('20% en custodia protegida');
      expect(res.messages[0].text).toContain('REF: u7MlNGik');
      expect(res.nextState.step).toBe('guide_step_3');
      state = res.nextState;

      // Paso 4: Llaves y saldo 80% al llegar
      res = processAssistantAction('w_guide_step_4', state, mockListings);
      expect(res.messages[0].mockupStep).toBe(4);
      expect(res.messages[0].text).toContain('Saldo del 80% restante al llegar');
      expect(res.messages[0].text).toContain('planta eléctrica activa');
      expect(res.nextState.step).toBe('guide_step_4');
    });

    it('responde a menu_20_80 con la explicación del anticipo y saldo', () => {
      const state: WizardSearchState = { step: 'welcome' };
      const { messages, nextState } = processAssistantAction('menu_20_80', state, mockListings);

      expect(messages.length).toBe(1);
      expect(messages[0].text).toContain('20/80');
      expect(messages[0].text).toContain('Anticipo protegido (20%)');
      expect(messages[0].quickReplies?.some((q) => q.key === 'menu_step_by_step')).toBe(true);
      expect(nextState.step).toBe('faq_20_80');
    });

    it('entrega mensaje cálido y miniatura directa de alojamiento con planta en menu_services', () => {
      const state: WizardSearchState = { step: 'welcome' };
      const { messages, nextState } = processAssistantAction('menu_services', state, mockListings);

      expect(messages.length).toBe(1);
      expect(messages[0].text).toContain('tranquilidad y confort');
      expect(messages[0].listingRecommendation).toBeDefined();
      expect(messages[0].listingRecommendation?.id).toBe('listing-1');
      expect(messages[0].quickReplies?.some((q) => q.key === 'w_next_option')).toBe(true);
      expect(nextState.step).toBe('faq_services');
    });

    it('filtra y recomienda exclusivamente alojamientos con planta eléctrica en w_filter_power', () => {
      const state: WizardSearchState = { step: 'faq_services' };
      const { messages, nextState } = processAssistantAction('w_filter_power', state, mockListings);

      expect(messages.length).toBe(1);
      expect(messages[0].listingRecommendation).toBeDefined();
      expect(messages[0].listingRecommendation?.id).toBe('listing-1');
      expect(nextState.matchedListingIds).toEqual(['listing-1', 'listing-2']);
      expect(nextState.matchedListingIds).not.toContain('listing-3');
    });

    it('guía el tracking de reservas mediante botones táctiles sin requerir escritura', () => {
      const state: WizardSearchState = { step: 'welcome' };
      const { messages, nextState } = processAssistantAction('menu_tracking', state, mockListings);

      expect(messages.length).toBe(1);
      expect(messages[0].text).toContain('Mis Viajes');
      expect(messages[0].quickReplies?.some((q) => q.key === 'menu_goto_trips')).toBe(true);
      expect(messages[0].quickReplies?.some((q) => q.key === 'menu_advisor')).toBe(true);
      expect(nextState.step).toBe('tracking');
    });

    it('permite navegación directa a Mis Viajes desde menu_goto_trips', () => {
      const state: WizardSearchState = { step: 'tracking' };
      const { messages } = processAssistantAction('menu_goto_trips', state, mockListings);

      expect(messages.length).toBe(1);
      expect(messages[0].quickReplies?.some((q) => q.key === 'action_navigate_trips')).toBe(true);
    });

    it('ejecuta el Wizard completo en 4 pasos', () => {
      const state: WizardSearchState = { step: 'welcome' };

      // Paso 1: Iniciar búsqueda -> pide fecha
      let res = processAssistantAction('menu_search', state, mockListings);
      expect(res.nextState.step).toBe('wizard_dates');
      expect(res.messages[0].quickReplies?.some((q) => q.key === 'w_date_weekend')).toBe(true);

      // Paso 2: Elegir fin de semana -> pide capacidad
      res = processAssistantAction('w_date_weekend', res.nextState, mockListings);
      expect(res.nextState.step).toBe('wizard_capacity');
      expect(res.nextState.dateType).toBe('weekend');
      expect(res.messages[0].quickReplies?.some((q) => q.key === 'w_cap_1_2')).toBe(true);

      // Paso 3: Elegir 1-2 personas -> pide rango de precio
      res = processAssistantAction('w_cap_1_2', res.nextState, mockListings);
      expect(res.nextState.step).toBe('wizard_price');
      expect(res.nextState.capacityTier).toBe('1-2');
      expect(res.messages[0].quickReplies?.some((q) => q.key === 'w_price_0')).toBe(true);

      // Paso 4: Elegir rango $50-$65 (índice 0) -> entrega recomendación
      res = processAssistantAction('w_price_0', res.nextState, mockListings);
      expect(res.nextState.step).toBe('wizard_results');
      expect(res.messages[0].listingRecommendation).toBeDefined();
      expect(res.messages[0].listingRecommendation?.id).toBe('listing-1');
    });

    it('permite ciclar opciones si hay múltiples resultados coincidentes', () => {
      const state: WizardSearchState = {
        step: 'wizard_results',
        matchedListingIds: ['listing-1', 'listing-3'],
        currentResultIndex: 0,
      };

      const res = processAssistantAction('w_next_option', state, mockListings);
      expect(res.nextState.currentResultIndex).toBe(1);
      expect(res.messages[0].listingRecommendation?.id).toBe('listing-3');
    });
  });

  describe('processTextInput', () => {
    it('reconoce una referencia válida y responde positivamente', () => {
      const state: WizardSearchState = { step: 'tracking' };
      const res = processTextInput('REF: u7MlNGik', state);

      expect(res.messages[0].text).toContain('REF: u7MlNGik');
      expect(res.messages[0].text).toContain('Estado');
    });

    it('alerta amablemente ante una referencia con formato inválido', () => {
      const state: WizardSearchState = { step: 'tracking' };
      const res = processTextInput('123', state);

      expect(res.messages[0].text).toContain('No reconocemos ese formato');
      expect(res.messages[0].text).toContain('REF: u7MlNGik');
    });
  });
});
