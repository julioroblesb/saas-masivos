import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ context, page, request }) => {
  const session = await (await request.get('http://127.0.0.1:54330/fixture-session')).json();
  await context.addCookies([
    {
      name: 'sb-127-auth-token',
      value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`,
      domain: '127.0.0.1',
      path: '/',
    },
  ]);
  await context.addInitScript((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session));
    localStorage.setItem('theme', 'light');
  }, session);
  await page.route('**/api/wa/status', (route) =>
    route.fulfill({ json: { status: 'conectado', is_demo: false } }),
  );
});

test('daily workspace is accessible, responsive and links to real sections', async ({
  page,
  isMobile,
}) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text());
  });
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Tu negocio, de un vistazo' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir agenda', exact: true })).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: '780.00' }).first()).toBeVisible();
  if (isMobile)
    await expect(page.getByRole('navigation', { name: 'Accesos rápidos' })).toBeVisible();
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
  await expect(page.getByRole('link', { name: 'Servicios', exact: true })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Productos', exact: true })).toHaveCount(0);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.getByRole('button', { name: 'Activar tema oscuro', exact: true }).click();
  await expect(page.locator('body')).toHaveClass(/dark/);
  const darkResult = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(darkResult.violations).toEqual([]);
  expect(runtimeErrors).toEqual([]);
});

test('navigation search works with keyboard and restores focus', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Buscar una sección', exact: true }).click();
  const search = page.getByRole('combobox', { name: 'Nombre de la sección' });
  await expect(search).toBeFocused();
  await search.fill('cobranza');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/dashboard\/cobranza/);
  await page.getByRole('button', { name: 'Buscar una sección', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Buscar una sección', exact: true })).toBeFocused();
});

test('client search handles accents, segments, pagination and no results', async ({ page }) => {
  await page.goto('/dashboard/clientes');
  await expect(page.getByText('1–10 de 16 clientes', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByText('11–16 de 16 clientes', { exact: true })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Buscar clientes' }).fill('lucia');
  await expect(page.getByText('1–1 de 1 clientes', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lucía Fernández', exact: true })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Buscar clientes' }).fill('nadie-con-este-nombre');
  await expect(page.getByRole('heading', { name: 'No encontramos coincidencias' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
  await page.getByRole('button', { name: /^VIP / }).click();
  await expect(page.getByText('1–3 de 3 clientes', { exact: true })).toBeVisible();
});

test('client dialog traps focus, validates and returns to its trigger', async ({ page }) => {
  await page.goto('/dashboard/clientes');
  const trigger = page.getByRole('button', { name: 'Nuevo Cliente', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo Cliente' });
  await expect(dialog).toBeVisible();
  await page.getByLabel('Teléfono *', { exact: true }).fill('123');
  await page.getByRole('button', { name: 'Guardar Cliente', exact: true }).click();
  await expect(page.locator('#client-form-error')).toContainText('9 dígitos');
  await expect(page.getByLabel('Teléfono *', { exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('agenda is usable as a list, filtered calendar and keyboard detail', async ({ page }) => {
  await page.goto('/dashboard/agenda');
  await expect(page.getByRole('button', { name: 'Lista', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('searchbox', { name: 'Buscar citas' }).fill('valentina');
  await expect(page.getByText('1 cita en este período', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Valentina Torres/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Vista de calendario' }).click();
  await expect(page.getByRole('button', { name: 'Vista de calendario' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
});

test('mobile drawer closes with Escape and returns focus', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Drawer is only used on small screens');
  await page.goto('/dashboard');
  const trigger = page.getByRole('button', { name: 'Abrir menú de navegación' });
  await trigger.click();
  await expect(page.getByRole('dialog', { name: 'Menú de navegación' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Menú de navegación' })).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('catalog search and empty states have next actions', async ({ page }) => {
  await page.goto('/dashboard/servicios');
  await page.getByRole('searchbox', { name: 'Buscar servicios' }).fill('masaje');
  await expect(page.getByRole('heading', { name: 'Masaje relajante' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Limpieza facial profunda' })).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Buscar servicios' }).fill('sin-coincidencias');
  await expect(page.getByText('No encontramos coincidencias.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar búsqueda', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Limpieza facial profunda' })).toBeVisible();
  await page.getByRole('button', { name: 'Nuevo Servicio', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Nuevo Servicio', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('login exposes password visibility and useful authentication errors', async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico', { exact: true }).fill('persona@example.com');
  await page.getByLabel('Contraseña', { exact: true }).fill('ejemplo-seguro');
  await page.getByRole('button', { name: 'Mostrar contraseña', exact: true }).click();
  await expect(page.getByLabel('Contraseña', { exact: true })).toHaveAttribute('type', 'text');
  await page.route('**/auth/v1/token?*', (route) =>
    route.fulfill({
      status: 400,
      json: {
        error: 'invalid_grant',
        error_description: 'Invalid login credentials',
        msg: 'Invalid login credentials',
      },
    }),
  );
  await page.getByRole('button', { name: 'Acceder al Panel' }).click();
  await expect(page.locator('#login-error')).toContainText(
    'El correo o la contraseña no coinciden',
  );
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
});

test('connection notice helps recover without leaving the current page', async ({
  page,
  context,
}) => {
  await page.goto('/dashboard');
  await context.setOffline(true);
  await expect(page.getByRole('alert').filter({ hasText: 'Estás sin conexión' })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole('alert').filter({ hasText: 'Estás sin conexión' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Tu negocio, de un vistazo' })).toBeVisible();
});
