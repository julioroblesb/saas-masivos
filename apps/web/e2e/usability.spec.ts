import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const width of [1440, 390]) {
  for (const theme of ['light', 'dark']) {
    test(`workspace sections remain readable and fit ${width}px in ${theme}`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width, height: 900 });
      await page.route('**/api/wa/status', (route) =>
        route.fulfill({ json: { status: 'desconectado', qr: null, is_demo: false } }),
      );
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      await page.goto('/login');
      await page.getByLabel('Correo Electrónico').fill('owner-a@local.test');
      await page.getByLabel('Contraseña', { exact: true }).fill('LocalTest123!');
      await page.getByRole('button', { name: 'Acceder al Panel' }).click();
      await expect(page).toHaveURL(/\/dashboard$/, { timeout: 45_000 });
      for (const section of [
        '',
        'atenciones',
        'agenda',
        'clientes',
        'cobranza',
        'servicios',
        'trabajadoras',
        'campanas',
        'mensajeria',
        'configuracion',
      ]) {
        await page.goto(`/dashboard${section ? '/' + section : ''}`);
        await expect(page.locator('main h1').first()).toBeVisible();
        if (theme === 'dark') await expect(page.locator('body')).toHaveClass(/dark/);
        else await expect(page.locator('body')).not.toHaveClass(/dark/);
        const results = await new AxeBuilder({ page })
          .include('main')
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze();
        expect(
          results.violations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => ({ html: n.html, message: n.failureSummary })),
          })),
          `${section || 'dashboard'} at ${width}px ${theme}`,
        ).toEqual([]);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          section,
        ).toBeLessThanOrEqual(width);
        if (section === 'configuracion') {
          const follow = page.getByRole('checkbox', {
            name: 'Activar seguimiento automático',
            exact: true,
          });
          await follow.uncheck();
          await expect(
            page.getByRole('textbox', { name: 'Mensaje de seguimiento', exact: true }),
          ).toBeDisabled();
          await follow.check();
          await expect(
            page.getByRole('textbox', { name: 'Mensaje de seguimiento', exact: true }),
          ).toBeEnabled();
        }
      }
    });

    test(`superadmin sections remain readable and fit ${width}px in ${theme}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 900 });
      await page.route('**/api/wa/status', (route) =>
        route.fulfill({ json: { status: 'desconectado', qr: null, is_demo: false } }),
      );
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      await page.goto('/login');
      await page.getByLabel('Correo Electrónico').fill('superadmin@local.test');
      await page.getByLabel('Contraseña', { exact: true }).fill('LocalTest123!');
      await page.getByRole('button', { name: 'Acceder al Panel' }).click();
      await expect(page).toHaveURL(/\/admin$/, { timeout: 45_000 });
      for (const name of [/Clientes reales \(/, /Cuentas demo \(/, /WhatsApp \(/]) {
        await page.getByRole('button', { name }).click();
        const results = await new AxeBuilder({ page })
          .include('main')
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze();
        expect(
          results.violations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => ({ html: n.html, message: n.failureSummary })),
          })),
          `${name} at ${width}px ${theme}`,
        ).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
      }
    });
  }
}

test('More stays clickable while the scroll shortcut is visible, including at 320px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico').fill('owner-a@local.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('LocalTest123!');
  await page.getByRole('button', { name: 'Acceder al Panel' }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 45_000 });
  await page.goto('/dashboard/atenciones');
  await expect(page.getByRole('button', { name: /Nueva Atención/ })).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Buscar atenciones' })
    .fill('ningun-cliente-con-este-nombre-ux');
  await expect(
    page.getByText('No encontramos atenciones con esa búsqueda.', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar búsqueda de atenciones', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Buscar atenciones' })).toHaveValue('');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const up = page.getByRole('button', { name: 'Volver arriba', exact: true });
  await expect(up).toBeVisible();
  const more = page.getByRole('button', { name: 'Más', exact: true });
  const upBounds = (await up.boundingBox())!,
    moreBounds = (await more.boundingBox())!;
  expect(upBounds.y + upBounds.height).toBeLessThan(moreBounds.y);
  const copyright = (await page.locator('.workspace-footer > span').last().boundingBox())!;
  expect(copyright.x + copyright.width).toBeLessThan(upBounds.x);
  expect(
    await more.evaluate((b) => {
      const r = b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }),
  ).toBe(true);
  await more.click();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('link', { name: 'Servicios', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await up.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

for (const width of [1440, 390]) {
  test(`reception dialogs and payment modes remain accessible in dark at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const { createClient } = await import('@supabase/supabase-js');
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url))
      throw Error('Local database required');
    const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
    const visit = await db
      .from('spa_visits')
      .select('id')
      .eq('company_id', '00000000-0000-4000-8000-000000000001')
      .eq('status', 'en_curso')
      .limit(1)
      .single();
    expect(visit.error).toBeNull();
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.goto('/login');
    await page.getByLabel('Correo Electrónico').fill('owner-a@local.test');
    await page.getByLabel('Contraseña', { exact: true }).fill('LocalTest123!');
    await page.getByRole('button', { name: 'Acceder al Panel' }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 45_000 });
    await page.goto(`/dashboard/atenciones?visit=${visit.data!.id}&action=finish`);
    const finish = page.getByRole('dialog', { name: 'Finalizar atención', exact: true });
    await expect(finish).toBeVisible();
    for (const mode of ['Pago completo', 'Abono parcial', 'Cobrar después']) {
      await finish.getByRole('button', { name: mode, exact: true }).click();
      await expect(finish.getByRole('button', { name: mode, exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      const result = await new AxeBuilder({ page })
        .include('[role="dialog"]')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => ({ html: n.html, message: n.failureSummary })),
        })),
        mode,
      ).toEqual([]);
    }
    await finish.getByRole('button', { name: 'Cerrar finalización', exact: true }).click();
    await page.getByRole('button', { name: 'Reprogramar / editar', exact: true }).first().click();
    const edit = page.getByRole('dialog', { name: 'Editar atención', exact: true });
    await expect(edit.getByRole('combobox', { name: 'Servicio', exact: true })).toBeVisible();
    const editAudit = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(
      editAudit.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({ html: n.html, message: n.failureSummary })),
      })),
    ).toEqual([]);
    await edit.getByRole('button', { name: 'Cerrar edición', exact: true }).click();
    await page.getByRole('button', { name: 'Nueva Atención', exact: true }).click();
    const form = page.getByRole('dialog', { name: 'Registrar nueva atención', exact: true });
    await expect(
      form.getByRole('combobox', { name: 'Seleccionar Cliente', exact: false }),
    ).toBeVisible();
    const formAudit = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(
      formAudit.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({ html: n.html, message: n.failureSummary })),
      })),
    ).toEqual([]);
    await form.getByRole('button', { name: 'Cerrar nueva atención', exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });
}
