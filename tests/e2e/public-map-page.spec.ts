import { test, expect } from '@playwright/test';

/* eslint-disable @typescript-eslint/no-explicit-any */
const setupErrorCapture = (page: any, consoleErrors: string[]) => {
  page.on('pageerror', (err: any) => consoleErrors.push(`PAGEERROR: ${err.message}`));
  page.on('console', (msg: any) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('BCV rate') && !text.includes('favicon')) {
        consoleErrors.push(`CONSOLE: ${text}`);
      }
    }
  });
};

test.describe('Suite E2E: Ruta Pública de Mapa Interactivo (/mapa)', () => {
  test('PUBMAP-01: Carga la URL /mapa, renderiza el header de inventario y los marcadores', async ({ page }) => {
    const consoleErrors: string[] = [];
    setupErrorCapture(page, consoleErrors);

    await page.goto('/mapa');
    await page.waitForLoadState('domcontentloaded');

    // Comprobar que el header y el contador de propiedades existen
    const headerTitle = page.getByText(/alojamiento/i).first();
    await expect(headerTitle).toBeVisible({ timeout: 15000 });

    // Comprobar botón de compartir
    const shareBtn = page.locator('button:has-text("Compartir")');
    await expect(shareBtn).toBeVisible({ timeout: 10000 });

    // Comprobar contenedor del mapa de Google Maps o fallback
    const mapContainer = page.locator('.gm-style, [class*="h-screen w-screen"]').first();
    await expect(mapContainer).toBeVisible({ timeout: 20000 });

    // Verificar presencia de marcadores SVG con pastillas de precio si Google Maps está activo
    const gmStyle = page.locator('.gm-style').first();
    if (await gmStyle.isVisible()) {
      const markers = page.locator('.gm-style img[src*="data:image/svg+xml"]');
      await expect(markers.first()).toBeVisible({ timeout: 15000 });
      const count = await markers.count();
      expect(count).toBeGreaterThanOrEqual(1);

      // Clic en el primer marcador para verificar el recuadro InfoWindow
      await markers.first().click({ force: true });
      await page.waitForTimeout(600);
      const infoWindow = page.locator('.gm-style-iw, a[target="_blank"][href*="/listing/"]');
      if (await infoWindow.count() > 0) {
        await expect(infoWindow.first()).toBeVisible({ timeout: 5000 });
        const propertyLink = infoWindow.locator('a[href*="/listing/"]').first();
        if (await propertyLink.count() > 0) {
          await expect(propertyLink).toHaveAttribute('target', '_blank');
        }
      }
    }

    // Filtrar errores no críticos
    const fatalErrors = consoleErrors.filter(
      err => !err.includes('exchange rates') && !err.includes('ApiTargetBlockedMapError') && !err.includes('Failed to fetch')
    );
    expect(fatalErrors.length).toBe(0);
  });

  test('PUBMAP-02: El botón flotante en Home navega hacia /mapa', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    const mapButton = page.locator('a[href="/mapa"]:has-text("Ver en Mapa")');
    await expect(mapButton).toBeVisible({ timeout: 15000 });
    await mapButton.click();

    await page.waitForURL(/\/mapa/, { timeout: 10000 });
    expect(page.url()).toContain('/mapa');
  });
});
