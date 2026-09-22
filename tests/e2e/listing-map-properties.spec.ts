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

test.describe('Suite E2E: Mapa de Listings con Propiedades y Zoom Adaptativo', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
  });

  test('MAP-01: Navega al detalle, carga el mapa interactivo y renderiza marcadores de vecindario', async ({ page }) => {
    const consoleErrors: string[] = [];
    setupErrorCapture(page, consoleErrors);

    // Navegar al primer listing disponible
    const firstCard = page.locator('a[href*="/listing/"]').first();
    await expect(firstCard).toBeVisible({ timeout: 15000 });
    const href = await firstCard.getAttribute('href');
    expect(href).toBeTruthy();

    await page.goto(href!);
    await page.waitForLoadState('domcontentloaded');

    // Desplazarse a la sección Ubicación
    const mapHeading = page.locator('h3:has-text("Ubicación")');
    await expect(mapHeading).toBeVisible({ timeout: 15000 });
    await mapHeading.scrollIntoViewIfNeeded();

    // Confirmar que el mapa se inicializa sin romper la UI (Google Maps cargado o fallback seguro)
    const mapContainer = page.locator('.gm-style, [class*="group relative h-96"]').first();
    await expect(mapContainer).toBeVisible({ timeout: 20000 });

    // Verificar presencia de marcadores SVG en el mapa si Google Maps está activo
    const gmStyle = page.locator('.gm-style').first();
    if (await gmStyle.isVisible()) {
      const markers = page.locator('.gm-style img[src*="data:image/svg+xml"]');
      await expect(markers.first()).toBeVisible({ timeout: 15000 });
      const count = await markers.count();
      expect(count).toBeGreaterThanOrEqual(1);

      // Probar interacción con los controles de zoom
      const zoomInBtn = page.locator('button[aria-label="Acercar"], button[aria-label="Zoom in"], [title="Acercar"], [title="Zoom in"]').first();
      const zoomOutBtn = page.locator('button[aria-label="Alejar"], button[aria-label="Zoom out"], [title="Alejar"], [title="Zoom out"]').first();

      if (await zoomOutBtn.isVisible()) {
        await zoomOutBtn.click();
        await page.waitForTimeout(400);
      }
      if (await zoomInBtn.isVisible()) {
        await zoomInBtn.click();
        await page.waitForTimeout(400);
      }

      // MAP-02: Clic en marcador despliega el recuadro InfoWindow con enlace en nueva pestaña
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
});
