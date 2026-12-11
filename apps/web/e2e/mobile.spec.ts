import { expect, test } from '@playwright/test';

test('login remains usable without horizontal overflow on mobile', async ({ page }) => {
  await page.goto('/login');

  await expect(page.getByLabel('Correo Electrónico')).toBeVisible();
  await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Acceder al Panel' })).toBeVisible();

  const viewport = page.viewportSize();
  const bodyWidth = await page.locator('body').evaluate((body) => body.scrollWidth);
  expect(bodyWidth).toBeLessThanOrEqual(viewport?.width ?? bodyWidth);
});

test('reception payment controls remain inside the app and fit a mobile screen', async ({
  page,
}) => {
  const { createClient } = await import('@supabase/supabase-js');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url))
    throw Error('Mobile test requires local Supabase');
  const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const inserted = await db
    .from('spa_visits')
    .insert({
      company_id: '00000000-0000-4000-8000-000000000001',
      contact_id: '00000000-0000-4000-8000-000000000010',
      service_id: '00000000-0000-4000-8000-000000000020',
      status: 'en_curso',
      price_charged: 100,
      visit_date: new Date().toISOString(),
    })
    .select('id')
    .single();
  expect(inserted.error).toBeNull();
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico').fill('owner-a@local.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('LocalTest123!');
  await page.getByRole('button', { name: 'Acceder al Panel' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto(`/dashboard/atenciones?visit=${inserted.data!.id}&action=finish`);
  const modal = page.getByRole('dialog', { name: 'Finalizar atención', exact: true });
  await expect(modal).toBeVisible();
  await modal.getByRole('combobox', { name: 'Método de pago', exact: true }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.getByRole('option', { name: 'Efectivo', exact: true }).click();
  await page.getByLabel('Fecha y hora del pago', { exact: true }).click();
  await expect(page.locator('.flatpickr-calendar.open')).toBeVisible();
  await expect(
    page.locator(
      'select:visible,input[type="date"]:visible,input[type="datetime-local"]:visible,input[type="time"]:visible',
    ),
  ).toHaveCount(0);
  const viewport = page.viewportSize()!;
  const calendar = await page.locator('.flatpickr-calendar.open').boundingBox();
  expect(calendar!.x).toBeGreaterThanOrEqual(0);
  expect(calendar!.x + calendar!.width).toBeLessThanOrEqual(viewport.width);
  const calendarLayout = await page.locator('.flatpickr-calendar.open').evaluate((calendar) => {
    const bounds = calendar.getBoundingClientRect();
    const days = Array.from(calendar.querySelectorAll('.flatpickr-day')).map((day) =>
      day.getBoundingClientRect(),
    );
    const hour = calendar.querySelector<HTMLInputElement>('.flatpickr-hour')!;
    return {
      daysFit: days.every((day) => day.right <= bounds.right && day.left >= bounds.left),
      timeColor: getComputedStyle(hour).color,
      timeHeight: hour.getBoundingClientRect().height,
    };
  });
  expect(calendarLayout.daysFit).toBe(true);
  expect(calendarLayout.timeColor).not.toBe('rgb(255, 255, 255)');
  expect(calendarLayout.timeHeight).toBeGreaterThan(20);
  await page.screenshot({
    path: '../../docs/refactor/19-reception-experience/after-mobile-payment.png',
  });
  await page.keyboard.press('Escape');
  await expect(modal).toBeVisible();
  await modal.getByRole('button', { name: 'Cerrar finalización' }).click();
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(
    viewport.width,
  );
});
