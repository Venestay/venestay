import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = 'rodriguezzcarlose@gmail.com';
const ADMIN_PASSWORD = 'Venestay1015';

test.describe.serial('Suite 7: Acceso Restringido al Calendario de Anfitrión', () => {
  let calendarUrl = '';

  test('Generar y copiar el enlace del anfitrión desde el panel de admin', async ({ page, context }) => {
    // Permitir acceso al portapapeles
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);

    // 1. Iniciar sesión como administrador
    await page.goto('/');
    try {
      await page.getByRole('button', { name: /iniciar sesión|ingresar|entrar/i }).click({ timeout: 4000 });
    } catch {
      await page.getByRole('navigation').getByRole('button').nth(1).click();
      await page.getByText(/iniciar sesión|ingresar/i).click();
    }
    await page.getByLabel(/^correo electrónico$/i).fill(ADMIN_EMAIL);
    await page.getByLabel(/^contraseña$/i).fill(ADMIN_PASSWORD);
    await page.getByRole('dialog').getByRole('button', { name: /^iniciar sesión$/i }).click();
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15000 });
    
    // 2. Ir al panel de administración -> Propiedades
    await page.goto('/admin/mis-propiedades');
    
    // 3. Esperar a que carguen las propiedades (se muestra botón Añadir Propiedad)
    await expect(page.getByRole('button', { name: /añadir propiedad/i }).first()).toBeVisible({ timeout: 15000 });
    
    // 4. Hacer clic en el botón de "Copiar enlace del anfitrión" de la primera propiedad
    const copyLinkBtn = page.getByRole('button', { name: 'Copiar enlace del anfitrión' }).first();
    await expect(copyLinkBtn).toBeVisible({ timeout: 10000 });
    await copyLinkBtn.click();
    
    // Verificar el toast "Enlace copiado"
    await expect(page.getByText(/Enlace copiado/i)).toBeVisible({ timeout: 10000 });
    
    // 5. Leer el portapapeles
    calendarUrl = await page.evaluate(() => navigator.clipboard.readText());
    
    expect(calendarUrl).toContain('/anfitrion/calendario/');
    expect(calendarUrl).toContain('token=');
  });

  test('Interactuar con el calendario restringido', async ({ browser }) => {
    // Usamos un nuevo contexto de navegador para estar desconectados
    expect(calendarUrl).toBeTruthy();
    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. Visitar la URL generada sin estar logueado
    await page.goto(calendarUrl);
    
    // Verificar que estemos en la página del calendario y se cargue correctamente
    await expect(page.getByText('Gestión de Disponibilidad')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Disponible')).toBeVisible();

    // 1.5 Limpiar el calendario si hay fechas bloqueadas previas (para evitar colisiones de estado)
    const clearAllBtn = page.getByRole('button').filter({ hasText: 'Limpiar todo' }).first();
    if (await clearAllBtn.isEnabled({ timeout: 2000 }).catch(() => false)) {
      await clearAllBtn.click();
      await page.waitForTimeout(2000); // Esperar a que se limpie
    }

    // 2. Bloquear fechas
    // Clic en el próximo mes
    await page.getByRole('button', { name: 'Mes siguiente' }).click();
    await page.waitForTimeout(1000);
    
    // Clic en el día 15 y 16
    await page.getByText('15', { exact: true }).first().click();
    await page.getByText('16', { exact: true }).first().click();
    
    // Clic en "Bloquear Rango"
    const blockBtn = page.getByRole('button', { name: 'Bloquear el rango de fechas seleccionado', exact: true });
    await expect(blockBtn).toBeVisible();
    await blockBtn.click();
    
    // Esperar mensaje de éxito
    await expect(page.getByText(/bloqueado(s)? correctamente/i)).toBeVisible({ timeout: 10000 });

    // 3. Desbloquear fechas
    await page.getByText('15', { exact: true }).first().click();
    
    const unblockBtn = page.getByRole('button', { name: 'Desbloquear el rango de fechas seleccionado' });
    await expect(unblockBtn).toBeVisible();
    await unblockBtn.click();
    
    // Esperar mensaje de éxito
    await expect(page.getByText(/desbloqueado(s)? correctamente/i)).toBeVisible({ timeout: 10000 });
    
    // 4. Limpiar selección
    await page.getByText('20', { exact: true }).first().click();
    const clearBtn = page.getByRole('button', { name: 'Limpiar selección de rango' });
    await expect(clearBtn).toBeVisible();
    await clearBtn.click();
    await expect(clearBtn).toBeHidden();

    await context.close();
  });

  test('Validar pantalla de error para token inválido', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    // Construir una URL inválida
    const invalidUrl = calendarUrl.replace(/token=[\w-]+/, 'token=invalid-token-12345');
    await page.goto(invalidUrl);
    
    // Verificar que aparece la pantalla de error
    await expect(page.getByText('Acceso no autorizado')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('El enlace proporcionado no es válido o ha expirado')).toBeVisible();

    await context.close();
  });
});
