import { test, expect } from '@playwright/test';

test.describe('SPEC-TESTING-WEBMCP-PLAYWRIGHT-001 — WebMCP Testing Arnés con Playwright', () => {
  test('debe inicializar window.modelContext y exponer el catálogo de herramientas', async ({ page }) => {
    await page.goto('/');

    const isContextAvailable = await page.evaluate(() => {
      return typeof window.modelContext !== 'undefined';
    });
    expect(isContextAvailable).toBe(true);

    const toolNames = await page.evaluate(() => {
      const tools = window.modelContext?.getTools() || [];
      return tools.map((t) => t.name);
    });

    expect(toolNames).toContain('calculateQuote20_80');
    expect(toolNames).toContain('searchListings');
  });

  test('debe ejecutar la herramienta calculateQuote20_80 con precisión financiera', async ({ page }) => {
    await page.goto('/');

    // Caso 1: 3 noches a $150/noche = $450 total -> 20% = $90, 80% = $360
    const quote = await page.evaluate(async () => {
      return await window.modelContext?.executeTool('calculateQuote20_80', {
        pricePerNight: 150,
        nights: 3,
      });
    });

    expect(quote).toEqual({
      pricePerNight: 150,
      nights: 3,
      subtotal: 450,
      custody20: 90,
      hostDirect80: 360,
      currency: 'USD',
    });

    // Caso 2: Validación de errores ante noches inválidas
    const errorResult = await page.evaluate(async () => {
      try {
        await window.modelContext?.executeTool('calculateQuote20_80', {
          pricePerNight: 100,
          nights: 0,
        });
        return { success: true };
      } catch (err: unknown) {
        return { success: false, message: (err as Error).message };
      }
    });

    expect(errorResult.success).toBe(false);
    expect(errorResult.message).toContain('nights debe ser al menos 1');
  });

  test('debe ejecutar la herramienta searchListings filtrando por ciudad y precio', async ({ page }) => {
    await page.goto('/');

    const caracasListings = await page.evaluate(async () => {
      return await window.modelContext?.executeTool('searchListings', {
        city: 'Caracas',
      });
    });

    expect(Array.isArray(caracasListings)).toBe(true);
    expect((caracasListings as Array<{ city: string }>).length).toBeGreaterThan(0);
    for (const listing of caracasListings as Array<{ city: string }>) {
      expect(listing.city).toBe('Caracas');
    }

    const priceFiltered = await page.evaluate(async () => {
      return await window.modelContext?.executeTool('searchListings', {
        maxPrice: 60,
      });
    });

    expect(Array.isArray(priceFiltered)).toBe(true);
    for (const listing of priceFiltered as Array<{ pricePerNight: number }>) {
      expect(listing.pricePerNight).toBeLessThanOrEqual(60);
    }
  });
});
