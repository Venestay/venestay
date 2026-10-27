import { WebMCPQuoteResult, WebMCPToolDefinition } from '../types';

export interface CalculateQuoteArgs {
  pricePerNight: number;
  nights: number;
}

export const calculateQuoteTool: WebMCPToolDefinition<CalculateQuoteArgs, WebMCPQuoteResult> = {
  name: 'calculateQuote20_80',
  description: 'Calcula el desglose del modelo financiero UCP VeneStay (20% custodia garantizada + 80% directo al anfitrión en check-in).',
  parameters: {
    type: 'object',
    properties: {
      pricePerNight: {
        type: 'number',
        description: 'Precio por noche en USD',
        required: true,
      },
      nights: {
        type: 'number',
        description: 'Cantidad de noches de estancia',
        required: true,
      },
    },
    required: ['pricePerNight', 'nights'],
  },
  execute: ({ pricePerNight, nights }) => {
    if (typeof pricePerNight !== 'number' || pricePerNight <= 0) {
      throw new Error('[WebMCP] pricePerNight debe ser un número positivo');
    }
    if (typeof nights !== 'number' || nights < 1) {
      throw new Error('[WebMCP] nights debe ser al menos 1');
    }

    const subtotal = Number((pricePerNight * nights).toFixed(2));
    const custody20 = Number((subtotal * 0.2).toFixed(2));
    const hostDirect80 = Number((subtotal - custody20).toFixed(2));

    return {
      pricePerNight,
      nights,
      subtotal,
      custody20,
      hostDirect80,
      currency: 'USD',
    };
  },
};

export interface SearchListingsFilterArgs {
  query?: string;
  minPrice?: number;
  maxPrice?: number;
  city?: string;
}

export interface WebMCPListingPreview {
  id: string;
  title: string;
  city: string;
  pricePerNight: number;
}

export const searchListingsTool: WebMCPToolDefinition<SearchListingsFilterArgs, WebMCPListingPreview[]> = {
  name: 'searchListings',
  description: 'Filtra y busca propiedades disponibles en VeneStay según ciudad o rango de precio.',
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Palabra clave en el título o descripción' },
      city: { type: 'string', description: 'Ciudad venezolana (Caracas, Lechería, Margarita, etc.)' },
      minPrice: { type: 'number', description: 'Precio mínimo por noche' },
      maxPrice: { type: 'number', description: 'Precio máximo por noche' },
    },
  },
  execute: ({ query, minPrice, maxPrice, city }) => {
    // Lista de referencia base para agentes y testing automatizado
    const baseCatalog: WebMCPListingPreview[] = [
      { id: 'mock-ccs-1', title: 'Apartamento de Lujo en Altamira', city: 'Caracas', pricePerNight: 85 },
      { id: 'mock-lec-2', title: 'Villa frente al canal en Lechería', city: 'Lechería', pricePerNight: 120 },
      { id: 'mock-mrg-3', title: 'Penthouse vista al mar en Playa El Ángel', city: 'Margarita', pricePerNight: 65 },
      { id: 'mock-ccs-4', title: 'Estudio moderno en Las Mercedes', city: 'Caracas', pricePerNight: 50 },
    ];

    return baseCatalog.filter((listing) => {
      if (city && listing.city.toLowerCase() !== city.toLowerCase()) {
        return false;
      }
      if (typeof minPrice === 'number' && listing.pricePerNight < minPrice) {
        return false;
      }
      if (typeof maxPrice === 'number' && listing.pricePerNight > maxPrice) {
        return false;
      }
      if (query && !listing.title.toLowerCase().includes(query.toLowerCase())) {
        return false;
      }
      return true;
    });
  },
};
