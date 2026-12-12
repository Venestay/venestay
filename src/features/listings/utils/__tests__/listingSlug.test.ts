import { describe, it, expect } from 'vitest';
import { slugifyListingTitle, getListingPath } from '../listingSlug';

describe('listingSlug utils', () => {
  describe('slugifyListingTitle', () => {
    it('normaliza acentos en español, eñe y mayúsculas', () => {
      expect(slugifyListingTitle('Apartamento en Lechería — Vista al Caño')).toBe(
        'apartamento-en-lecheria-vista-al-cano'
      );
    });

    it('elimina símbolos especiales y colapsa guiones múltiples', () => {
      expect(slugifyListingTitle('  ¡Villa #1 / Playa Mansa!! (2026)  ')).toBe(
        'villa-1-playa-mansa-2026'
      );
    });

    it('usa fallback cuando el título está vacío o solo tiene símbolos', () => {
      expect(slugifyListingTitle('')).toBe('propiedad');
      expect(slugifyListingTitle('*** /// !!!', 'alojamiento')).toBe('alojamiento');
    });

    it('recorta títulos excesivamente largos sin dejar guión final', () => {
      const longTitle = 'Apartamento ' + 'super-largo '.repeat(20);
      const slug = slugifyListingTitle(longTitle);
      expect(slug.length).toBeLessThanOrEqual(96);
      expect(slug.endsWith('-')).toBe(false);
    });
  });

  describe('getListingPath', () => {
    it('usa el slug cuando está presente', () => {
      expect(
        getListingPath({
          id: 'listing-1779549166840',
          slug: 'apartamento-vista-mar-lecheria',
        })
      ).toBe('/listing/apartamento-vista-mar-lecheria');
    });

    it('cae al id técnico cuando el slug es undefined o vacío', () => {
      expect(getListingPath({ id: 'listing-1779549166840' })).toBe(
        '/listing/listing-1779549166840'
      );
      expect(getListingPath({ id: 'listing-1779549166840', slug: '   ' })).toBe(
        '/listing/listing-1779549166840'
      );
    });
  });
});
