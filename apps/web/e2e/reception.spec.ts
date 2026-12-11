import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url))
  throw Error('Reception tests require local Supabase');
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});
const tenant = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const service = '00000000-0000-4000-8000-000000000020';
const suffix = String(Date.now()).slice(-6);
let sequence = 0;
async function login(page: Page, admin = false) {
  await page.goto('/login');
  await page
    .getByLabel('Correo Electrónico')
    .fill(admin ? 'superadmin@local.test' : 'owner-a@local.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('LocalTest123!');
  await page.getByRole('button', { name: 'Acceder al Panel' }).click();
  await expect(page).toHaveURL(admin ? /\/admin$/ : /\/dashboard$/);
}
async function fixture(status = 'agendado') {
  sequence++;
  const phone = `5199${sequence}${suffix}`;
  const name = `Recepción ${suffix} ${sequence}`;
  const contact = await db
    .from('crm_marketing_contacts')
    .insert({ company_id: tenant, name, phone, document_number: `7${sequence}${suffix}` })
    .select()
    .single();
  expect(contact.error).toBeNull();
  const visit = await db
    .from('spa_visits')
    .insert({
      company_id: tenant,
      contact_id: contact.data!.id,
      service_id: service,
      visit_date: new Date().toISOString(),
      scheduled_date: new Date().toISOString(),
      price_charged: 100,
      status,
    })
    .select()
    .single();
  expect(visit.error).toBeNull();
  return { contact: contact.data!, visit: visit.data!, name };
}
async function todayInCalendar(page: Page, label: string) {
  await page.getByLabel(label, { exact: true }).click();
  await expect(page.locator('.flatpickr-calendar.open')).toBeVisible();
  await page.locator('.flatpickr-calendar.open .flatpickr-day.today').click();
}

test.describe('reception workflow with actual local persistence', () => {
  test.describe.configure({ timeout: 120_000 });
  test('DNI and phone identify the correct client among identical names', async ({ page }) => {
    const first = await fixture();
    const second = await fixture();
    await db
      .from('crm_marketing_contacts')
      .update({ name: first.name })
      .eq('id', second.contact.id);
    await login(page);
    await page.goto('/dashboard/agenda');
    await page.getByRole('button', { name: 'Nueva cita', exact: true }).click();
    const client = page.getByRole('combobox', { name: 'Cliente', exact: true });
    await client.fill(first.contact.document_number);
    await expect(page.getByRole('option')).toHaveCount(1);
    await expect(page.getByRole('option')).toContainText(`DNI ${first.contact.document_number}`);
    await client.fill(second.contact.phone.slice(2));
    await expect(page.getByRole('option')).toHaveCount(1);
    await expect(page.getByRole('option')).toContainText(`DNI ${second.contact.document_number}`);
    await page.getByRole('option').click();
    await expect(page.getByRole('dialog')).toContainText(second.contact.document_number);
    await expect(
      page.locator(
        'select:visible,input[type="date"]:visible,input[type="datetime-local"]:visible,input[type="time"]:visible',
      ),
    ).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.goto('/dashboard/atenciones');
    await page.getByRole('button', { name: /Nueva Atención/ }).click();
    const attentionDate = page.getByLabel('Fecha y hora de la atención', { exact: true });
    await expect(attentionDate).toBeDisabled();
    await page.getByRole('button', { name: 'Agendar para después', exact: true }).click();
    await expect(attentionDate).toBeEnabled();
    await attentionDate.click();
    await expect(page.locator('.flatpickr-calendar.open')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Sí, atender ahora', exact: true }).click();
    await expect(attentionDate).toBeDisabled();
    const receptionClient = page.getByRole('dialog').getByRole('combobox').first();
    await receptionClient.fill(first.contact.document_number);
    await expect(page.getByRole('option')).toHaveCount(1);
    await page.getByRole('option').click();
    await page.getByRole('dialog').getByRole('combobox').nth(1).click();
    await page.getByRole('option', { name: /Servicio Demo/ }).click();
    await page.getByRole('button', { name: 'Guardar Atención', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('spa_visits').select('id').eq('contact_id', first.contact.id)).data
            ?.length,
      )
      .toBe(2);
    expect(
      (await db.from('spa_visits').select('id').eq('contact_id', second.contact.id)).data,
    ).toHaveLength(1);
  });

  test('agenda arrival opens the same visit for payment and a dated debt', async ({ page }) => {
    const item = await fixture();
    await login(page);
    await page.goto('/dashboard/agenda');
    await page.getByRole('searchbox', { name: 'Buscar citas' }).fill(item.contact.document_number);
    await page.getByRole('button', { name: new RegExp(item.name) }).click();
    await page.getByRole('button', { name: 'El cliente llegó', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('spa_visits').select('status').eq('id', item.visit.id).single()).data
            ?.status,
      )
      .toBe('en_curso');
    await page.getByRole('link', { name: 'Finalizar y cobrar', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Finalizar atención', exact: true });
    await expect(dialog).toContainText(item.name);
    await dialog.getByRole('combobox', { name: 'Método de pago', exact: true }).click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.screenshot({
      path: '../../docs/refactor/19-reception-experience/after-payment-method.png',
    });
    await page.getByRole('option', { name: 'Yape', exact: true }).click();
    await page.getByLabel('Número de operación', { exact: true }).fill('0068241937');
    await page.getByLabel('Fecha y hora del pago', { exact: true }).click();
    await expect(page.locator('.flatpickr-calendar.open .flatpickr-time')).toBeVisible();
    await page.screenshot({
      path: '../../docs/refactor/19-reception-experience/after-payment-calendar.png',
    });
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Cobrar después', exact: true }).click();
    await dialog.getByRole('button', { name: 'Finalizar Atención', exact: true }).click();
    await expect(
      page.getByText('Selecciona la fecha de cobro del saldo pendiente.', { exact: true }),
    ).toBeVisible();
    expect(
      (await db.from('spa_visits').select('status').eq('id', item.visit.id).single()).data?.status,
    ).toBe('en_curso');
    await todayInCalendar(page, 'Fecha de cobro del saldo');
    await dialog.getByRole('button', { name: 'Finalizar Atención', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    const stored = await db.from('spa_visits').select().eq('id', item.visit.id).single();
    expect(stored.data?.status).toBe('completado');
    expect(stored.data?.payment_status).toBe('pendiente');
    expect(stored.data?.debt_due_date).toBeTruthy();
    await page.goto('/dashboard/cobranza');
    await page.getByRole('searchbox').fill(item.name);
    await page.getByRole('button', { name: 'Cobrar hoy', exact: true }).click();
    await expect(page.locator('main')).toContainText(item.name);
    await expect(page.locator('main')).toContainText('100.00');
  });

  test('reception can mark no-show and cancel, and history retains the outcomes', async ({
    page,
  }) => {
    const absent = await fixture(),
      cancelled = await fixture();
    await login(page);
    await page.goto('/dashboard/atenciones');
    const search = page.getByPlaceholder('Nombre, DNI, celular o servicio...');
    await search.fill(absent.name);
    await page.getByRole('button', { name: 'No asistió', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('spa_visits').select('status').eq('id', absent.visit.id).single()).data
            ?.status,
      )
      .toBe('no_asistio');
    await search.fill(cancelled.name);
    await page.getByRole('button', { name: 'Cancelar cita', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('spa_visits').select('status').eq('id', cancelled.visit.id).single()).data
            ?.status,
      )
      .toBe('cancelado');
    await page.getByRole('button', { name: /^Historial/ }).click();
    await page.getByPlaceholder('Buscar en esta página...').fill(cancelled.name);
    await expect(page.getByRole('article')).toContainText('Cancelada');
    await expect(page.getByRole('button', { name: 'Finalizar y cobrar', exact: true })).toHaveCount(
      0,
    );
  });

  test('rescheduling from agenda returns the same visit to reception with synchronized dates', async ({
    page,
  }) => {
    const item = await fixture('en_curso');
    await login(page);
    await page.goto('/dashboard/agenda');
    await page.getByRole('searchbox', { name: 'Buscar citas' }).fill(item.contact.document_number);
    await page.getByRole('button', { name: new RegExp(item.name) }).click();
    await page.getByRole('button', { name: 'Reprogramar', exact: true }).click();
    await page.getByLabel('Nueva fecha y hora', { exact: true }).click();
    const tomorrow = new Date(Date.now() + 86400000);
    if (tomorrow.getMonth() !== new Date().getMonth())
      await page.locator('.flatpickr-calendar.open .flatpickr-next-month').click();
    await page
      .locator('.flatpickr-calendar.open .flatpickr-day:not(.prevMonthDay):not(.nextMonthDay)')
      .filter({ hasText: new RegExp(`^${tomorrow.getDate()}$`) })
      .click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Guardar nueva fecha', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('spa_visits').select('status').eq('id', item.visit.id).single()).data
            ?.status,
      )
      .toBe('agendado');
    const stored = (await db.from('spa_visits').select().eq('id', item.visit.id).single()).data!;
    expect(stored.visit_date).toBe(stored.scheduled_date);
    expect(stored.contact_id).toBe(item.contact.id);
    expect(stored.service_id).toBe(service);
    expect(new Date(stored.visit_date).getTime()).toBeGreaterThan(Date.now());
  });

  test('another service retains client identity even from an old historical visit', async ({
    page,
  }) => {
    const item = await fixture('completado');
    await db
      .from('spa_visits')
      .update({ visit_date: '2026-01-01T15:00:00Z', scheduled_date: '2026-01-01T15:00:00Z' })
      .eq('id', item.visit.id);
    await login(page);
    await page.goto(`/dashboard/atenciones?visit=${item.visit.id}&action=extra`);
    const dialog = page.getByRole('dialog', { name: 'Registrar nueva atención', exact: true });
    await expect(dialog).toContainText(item.contact.document_number);
    await dialog.getByRole('combobox').nth(1).click();
    await page.getByRole('option', { name: /Servicio Demo/ }).click();
    await dialog.getByRole('button', { name: 'Guardar Atención', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    const visits = (
      await db
        .from('spa_visits')
        .select('id,contact_id,service_id,status')
        .eq('contact_id', item.contact.id)
    ).data!;
    expect(visits).toHaveLength(2);
    expect(visits.find((visit) => visit.id !== item.visit.id)).toMatchObject({
      contact_id: item.contact.id,
      service_id: service,
      status: 'en_curso',
    });
  });

  test('campaign records real audio and persists playable audio and a PDF attachment', async ({
    page,
  }) => {
    await login(page);
    await page.goto('/dashboard/campanas');
    await page.getByRole('combobox', { name: 'Tipo de mensaje 1' }).click();
    await page.getByRole('option', { name: /Audio/ }).click();
    await page.getByRole('button', { name: 'Iniciar Grabación de Audio', exact: true }).click();
    await expect(page.getByText(/Grabando.*1s/)).toBeVisible();
    await page.getByRole('button', { name: 'Detener', exact: true }).click();
    const preview = page.locator('audio');
    await expect(preview).toBeVisible();
    await expect
      .poll(async () => preview.evaluate((audio) => (audio as HTMLAudioElement).readyState))
      .toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Usar este audio', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Cambiar audio', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Agregar Mensaje', exact: true }).click();
    await page.getByRole('combobox', { name: 'Tipo de mensaje 2' }).click();
    await page.getByRole('option', { name: /Documento/ }).click();
    await page.locator('input[type=file][accept=".pdf,application/pdf"]').setInputFiles({
      name: 'indicaciones.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n1 0 obj <</Type /Catalog>> endobj\n%%EOF'),
    });
    await expect(page.getByText('indicaciones.pdf', { exact: true })).toBeVisible();
    await page.getByPlaceholder('Buscar nombre o teléfono...').fill('Cliente Demo');
    await page.getByRole('row').filter({ hasText: 'Cliente Demo' }).getByRole('checkbox').check();
    await expect(page.getByRole('region', { name: '3. Cadencia de envío' })).toContainText(
      'para 2 mensajes',
    );
    const files = await db.storage
      .from('spa-media')
      .list(`${tenant}/campaigns`, { sortBy: { column: 'created_at', order: 'desc' }, limit: 100 });
    expect(files.error).toBeNull();
    const audio = files.data!.find((file) => file.name.endsWith('.webm'));
    const pdf = files.data!.find((file) => file.name.endsWith('indicaciones.pdf'));
    expect(audio?.metadata?.size).toBeGreaterThan(1000);
    expect(pdf).toBeTruthy();
    for (const file of [audio!, pdf!]) {
      const publicUrl = db.storage
        .from('spa-media')
        .getPublicUrl(`${tenant}/campaigns/${file.name}`).data.publicUrl;
      expect((await page.request.get(publicUrl)).status()).toBe(200);
    }
    await page.getByRole('button', { name: 'Cambiar audio', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Iniciar Grabación de Audio', exact: true }),
    ).toBeVisible();
  });

  test('superadmin configures independent demo sender; actual queue worker uses it', async ({
    page,
    browser,
  }) => {
    const original = (
      await db.from('platform_demo_settings').select().eq('singleton', true).single()
    ).data!;
    const instance = 'local_demo_selected_sender';
    await db.from('wa_sessions').upsert({
      company_id: other,
      status: 'conectado',
      phone_number: '51911112222',
      evolution_instance_name: instance,
      next_allowed_send_at: null,
    });
    await page.request.post(`http://127.0.0.1:3199/fixture/open/${instance}`);
    try {
      await login(page, true);
      await page.getByRole('button', { name: /Cuentas demo/ }).click();
      await page.getByRole('combobox', { name: 'Remitente de mensajes demo', exact: true }).click();
      await page.getByRole('option', { name: /Tenant B Local/ }).click();
      await page
        .getByRole('checkbox', { name: 'Enviar mensajes al abrir una demo', exact: true })
        .check();
      await page.getByRole('button', { name: 'Guardar remitente', exact: true }).click();
      await expect
        .poll(
          async () =>
            (
              await db
                .from('platform_demo_settings')
                .select('sender_company_id')
                .eq('singleton', true)
                .single()
            ).data?.sender_company_id,
        )
        .toBe(other);
      const context = await browser.newContext();
      const demo = await context.newPage();
      await demo.goto('/demo');
      await demo.getByPlaceholder('Ej. Valentina Ruiz').fill('Demo Verificada');
      await demo.getByLabel('Nombre del negocio', { exact: true }).fill(`Demo Remitente ${suffix}`);
      await demo.getByPlaceholder('996 552 871').fill(`939${suffix}`);
      await demo.getByPlaceholder('Ej. Manicure y pedicure').fill('Salón');
      await demo.getByRole('button', { name: /demo/i }).click();
      await expect(demo.getByRole('heading', { name: 'Tu negocio, de un vistazo' })).toBeVisible({
        timeout: 45_000,
      });
      await expect(demo.locator('main')).toContainText('está en cola');
      const lead = (await db.from('demo_leads').select().eq('phone', `51939${suffix}`).single())
        .data!;
      const queue = (
        await db.from('crm_wa_queue').select().eq('id', lead.welcome_queue_id).single()
      ).data!;
      expect(queue.company_id).toBe(other);
      expect(lead.company_id).not.toBe(other);
      await db.from('crm_wa_queue').update({ priority: 1000 }).eq('id', queue.id);
      const run = await page.request.get('/api/cron/process-queue', {
        headers: { authorization: 'Bearer local-cron-token-for-isolated-tests' },
      });
      expect(run.status()).toBe(200);
      const delivered = (await db.from('crm_wa_queue').select().eq('id', queue.id).single()).data!;
      expect(delivered.status).toBe('sent');
      expect(delivered.provider_message_id).toMatch(/^local-receipt-/);
      const state = await (await page.request.get('http://127.0.0.1:3199/fixture/state')).json();
      expect(
        state.deliveries.some(
          (delivery: { path: string; body: { number: string } }) =>
            delivery.path.endsWith(instance) && delivery.body.number === queue.phone,
        ),
      ).toBe(true);
      await context.close();
    } finally {
      await db.from('platform_demo_settings').upsert(original);
      await db.from('wa_sessions').update({ status: 'desconectado' }).eq('company_id', other);
    }
  });
});
