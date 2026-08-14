import { test, expect } from '@playwright/test';

test.describe('E2E Audit: Google Analytics Multi-Module Navigation', () => {
  test('debe navegar secuencialmente por Home, Listing Detail y Mi Pasaporte capturando logs de GA', async ({ page }) => {
    const consoleLogs: string[] = [];
    const consoleErrors: string[] = [];

    // Escuchar eventos de consola
    page.on('console', (msg) => {
      const text = msg.text();
      consoleLogs.push(text);
      if (msg.type() === 'error') {
        consoleErrors.push(text);
      }
    });

    console.log('\n==================================================');
    console.log('PASO 1: Navegación al Módulo HOME (/)');
    console.log('==================================================');

    await page.goto('http://localhost:3000/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    const homeUrl = page.url();
    expect(homeUrl).toContain('localhost:3000');

    console.log('\n==================================================');
    console.log('PASO 2: Navegación al Módulo LISTING DETAIL (/listing/...)');
    console.log('==================================================');

    await page.goto('http://localhost:3000/listing/listing-1778769400229', {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(3000);

    const listingUrl = page.url();
    expect(listingUrl).toContain('listing-1778769400229');

    console.log('\n==================================================');
    console.log('PASO 3: Navegación al Módulo MI PASAPORTE (/mi-pasaporte)');
    console.log('==================================================');

    await page.goto('http://localhost:3000/mi-pasaporte', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    console.log('\n==================================================');
    console.log('REPORTE CONSOLIDADO DE LOGS DE CONSOLA Y ANALYTICS');
    console.log('==================================================');

    const analyticsLogs = consoleLogs.filter(
      (log) => log.includes('[Firebase]') || log.includes('[Firebase Analytics]') || log.includes('Analytics')
    );

    console.log('\n--- EVENTOS ANALYTICS CAPTURADOS EN CONSOLA ---');
    if (analyticsLogs.length === 0) {
      console.log('  ⚠️ Ningún log explícito de Analytics capturado (posible supresión en consola).');
    } else {
      analyticsLogs.forEach((log) => console.log('  🟢 [GA LOG]', log));
    }

    const errors403 = consoleErrors.filter((err) => err.includes('403') || err.includes('PERMISSION_DENIED'));
    console.log('\n--- ERRORES DE PERMISOS / 403 CAPTURADOS ---');
    if (errors403.length === 0) {
      console.log('  🎉 0 Errores 403 detectados. La API de Google Cloud responde correctamente.');
    } else {
      errors403.forEach((err) => console.log('  🔴 [ERROR 403]', err));
    }

    console.log('\n--- TOTAL ERRORES EN CONSOLA (EXCLUYENDO EXTENSIONES) ---');
    const appErrors = consoleErrors.filter((err) => !err.includes('contentscript.js'));
    console.log(`  Total errores relevantes: ${appErrors.length}`);
    appErrors.forEach((err) => console.log('  ⚠️ [APP ERROR]', err));
  });
});
