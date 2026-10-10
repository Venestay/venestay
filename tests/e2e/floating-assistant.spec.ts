import { test, expect } from '@playwright/test';

test.describe('E2E — Asistente VeneStay Flotante & Limpieza de UI Header', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
  });

  test('1. El botón redundante "¿Dudas? Asistente VeneStay" en el encabezado ha sido removido', async ({ page }) => {
    const redundantBtn = page.getByRole('button', { name: /¿Dudas\? Asistente VeneStay/i });
    await expect(redundantBtn).toHaveCount(0);
  });

  test('2. El launcher flotante del Asistente está visible en la esquina inferior derecha', async ({ page }) => {
    const launcher = page.getByRole('button', { name: /Abrir Asistente VeneStay/i });
    await expect(launcher).toBeVisible({ timeout: 10000 });
    await expect(launcher).toContainText('Asistente VeneStay');
  });

  test('3. Al hacer clic en el launcher se abre el panel del chat con el menú principal', async ({ page }) => {
    const launcher = page.getByRole('button', { name: /Abrir Asistente VeneStay/i });
    await launcher.click();

    // Cabecera del chat
    const chatHeader = page.getByRole('heading', { name: /Asistente VeneStay/i });
    await expect(chatHeader).toBeVisible();

    // Botones del menú principal
    await expect(page.getByRole('button', { name: /Buscar Alojamiento en Lechería/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /¿Cómo funciona el pago 20\/80\?/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Servicios de Respaldo/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Consultar mi Reserva/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Hablar con un Asesor Humano/i })).toBeVisible();
  });

  test('4. Responde correctamente a la consulta sobre el pago 20/80', async ({ page }) => {
    const launcher = page.getByRole('button', { name: /Abrir Asistente VeneStay/i });
    await launcher.click();

    const paymentBtn = page.getByRole('button', { name: /¿Cómo funciona el pago 20\/80\?/i });
    await paymentBtn.click();

    // Verificación de la respuesta con el modelo de protección 20/80
    await expect(page.getByText(/Anticipo protegido \(20%\)/i)).toBeVisible();
    await expect(page.getByText(/Saldo al llegar \(80%\)/i)).toBeVisible();
  });

  test('5. El escalamiento a WhatsApp está embebido con enlace correcto', async ({ page }) => {
    const launcher = page.getByRole('button', { name: /Abrir Asistente VeneStay/i });
    await launcher.click();

    // Enlace en el footer fijo del chat
    const whatsappLink = page.getByRole('link', { name: /WhatsApp/i });
    await expect(whatsappLink).toBeVisible();
    const href = await whatsappLink.getAttribute('href');
    expect(href).toContain('wa.me/584248680233');
  });

  test('6. Permite cerrar y volver a abrir el widget flotante limpiamente', async ({ page }) => {
    const launcher = page.getByRole('button', { name: /Abrir Asistente VeneStay/i });
    await launcher.click();

    const closeBtn = page.getByRole('button', { name: /Cerrar Asistente/i });
    await closeBtn.click();

    // El launcher vuelve a estar disponible
    await expect(launcher).toBeVisible();
  });
});
