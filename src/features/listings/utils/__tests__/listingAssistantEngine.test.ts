import { describe, it, expect } from 'vitest';
import {
  TRIP_REASONS,
  getCompanionOptionsForListing,
  getDateSuggestions,
  compilePresentationMessage,
  getHowToRentInfo,
} from '../listingAssistantEngine';

describe('SPEC-LISTING-SMART-ASSISTANT-001 — Listing Assistant Engine (Fase 1)', () => {
  describe('TRIP_REASONS', () => {
    it('debe tener al menos 4 motivos de viaje bien definidos', () => {
      expect(TRIP_REASONS.length).toBeGreaterThanOrEqual(4);
      const keys = TRIP_REASONS.map((r) => r.key);
      expect(keys).toContain('vacaciones');
      expect(keys).toContain('trabajo');
      expect(keys).toContain('familiar');
      expect(keys).toContain('relax');
    });
  });

  describe('getCompanionOptionsForListing', () => {
    it('genera opciones adaptadas para un listing de 2 personas', () => {
      const options = getCompanionOptionsForListing(2);
      expect(options.length).toBe(2);
      expect(options[0].guestsCount).toBe(1);
      expect(options[1].guestsCount).toBe(2);
    });

    it('genera opciones hasta 6 personas para una propiedad espaciosa', () => {
      const options = getCompanionOptionsForListing(6);
      expect(options.length).toBe(4);
      expect(options.some((o) => o.guestsCount === 6)).toBe(true);
    });

    it('maneja de forma segura valores extremos o menores a 1', () => {
      const options = getCompanionOptionsForListing(0);
      expect(options.length).toBe(1);
      expect(options[0].guestsCount).toBe(1);
    });
  });

  describe('getDateSuggestions', () => {
    it('genera 4 sugerencias incluyendo fin de semana y manual', () => {
      const refDate = new Date('2026-10-01T12:00:00Z');
      const suggestions = getDateSuggestions(refDate);

      expect(suggestions.length).toBe(4);
      expect(suggestions[0].type).toBe('weekend');
      expect(suggestions[0].nightsCount).toBe(2);
      expect(suggestions[0].startDate).toBeInstanceOf(Date);
      expect(suggestions[0].endDate).toBeInstanceOf(Date);

      expect(suggestions[1].type).toBe('nextweek');
      expect(suggestions[1].nightsCount).toBe(4);

      expect(suggestions[3].type).toBe('custom');
      expect(suggestions[3].startDate).toBeNull();
    });
  });

  describe('compilePresentationMessage', () => {
    it('compila un mensaje que supera con holgura los 20 caracteres mínimos', () => {
      const msg = compilePresentationMessage({
        reasonPhrase: 'unas vacaciones de descanso',
        companionPhrase: 'Viajamos en pareja',
        datePhrase: 'este fin de semana',
      });

      expect(msg.length).toBeGreaterThan(50);
      expect(msg).toContain('Viajamos en pareja');
      expect(msg).toContain('unas vacaciones de descanso');
      expect(msg).toContain('este fin de semana');
    });

    it('formatea fechas reales de inicio y fin si se proporcionan', () => {
      const start = new Date('2026-10-28T12:00:00Z');
      const end = new Date('2026-11-01T12:00:00Z');

      const msg = compilePresentationMessage({
        reasonPhrase: 'compromisos profesionales y trabajo',
        companionPhrase: 'Viajo solo',
        datePhrase: 'próximamente',
        startDate: start,
        endDate: end,
      });

      expect(msg).toContain('28 de octubre');
      expect(msg.length).toBeGreaterThan(60);
    });
  });

  describe('getHowToRentInfo', () => {
    it('proporciona la explicación estructurada de los 3 pasos y el modelo 20/80', () => {
      const info = getHowToRentInfo();
      expect(info.steps.length).toBe(3);
      expect(info.steps[0].stepNumber).toBe(1);
      expect(info.steps[1].title).toContain('20%');
      expect(info.steps[2].title).toContain('80%');
    });
  });
});
