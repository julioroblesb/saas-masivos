import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

// This suite must use the seeded LOCAL stack. Never point it at a hosted project.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url)) {
  throw new Error('business.spec.ts requires the isolated local Supabase stack on port 54321');
}
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const runId = String(Date.now()).slice(-7);
const clientName = `Auditoría María ${runId}`;
const clientPhone = `97${runId}`;
const editedPhone = `98${runId}`;
const companyId = '00000000-0000-4000-8000-000000000001';
async function login(page: Page, email = 'owner-a@local.test', password = 'LocalTest123!') {
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Acceder al Panel' }).click();
  await expect(page).toHaveURL(email.startsWith('superadmin') ? /\/admin$/ : /\/dashboard$/);
  await expect(
    page.getByRole('heading', {
      name: email.startsWith('superadmin')
        ? 'Panel de Administración SuperAdmin'
        : 'Tu negocio, de un vistazo',
    }),
  ).toBeVisible();
}

test.describe('real database user journeys', () => {
  test.describe.configure({ mode: 'default', timeout: 120_000 });
  test('owner can load every enabled workspace and its controls without runtime errors', async ({
    page,
  }) => {
    const failures: string[] = [];
    page.on('pageerror', (error) => failures.push(error.message));
    await login(page);
    for (const path of [
      '',
      '/clientes',
      '/servicios',
      '/trabajadoras',
      '/agenda',
      '/atenciones',
      '/cobranza',
      '/campanas',
      '/mensajeria',
      '/configuracion',
      '/bot',
    ]) {
      await page.goto(`/dashboard${path}`);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('body')).not.toContainText('Application error');
      await expect(page.locator('body')).not.toContainText('No pudimos cargar');
      await expect(page.locator('body')).not.toContainText('Error al cargar');
      await expect(page.locator('body')).not.toContainText('Could not');
    }
    expect(failures).toEqual([]);
    await page.goto('/dashboard/productos');
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('client create, edit, profile and archive preserve persisted identity', async ({ page }) => {
    await login(page);
    await page.goto('/dashboard/clientes');
    await page.getByRole('button', { name: /Nuevo Cliente/ }).click();
    await page.getByLabel('Nombre Completo').fill(clientName);
    await page.getByLabel('Teléfono *', { exact: true }).fill(clientPhone);
    await page.getByLabel('DNI / Documento').fill('12345678');
    await page.getByLabel('Correo Electrónico', { exact: true }).fill('maria@local.test');
    await page.getByRole('button', { name: /Guardar Cliente/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const { data, error } = await db
      .from('crm_marketing_contacts')
      .select('*')
      .eq('company_id', companyId)
      .eq('phone_normalized', `51${clientPhone}`)
      .single();
    expect(error).toBeNull();
    expect(data?.name).toBe(clientName);
    await page
      .getByRole('button', { name: `Editar a ${clientName}` })
      .filter({ visible: true })
      .click();
    await page.getByLabel('Nombre Completo').fill(`${clientName} Editada`);
    await page.getByLabel('Teléfono *', { exact: true }).fill(editedPhone);
    await page.getByLabel('Correo Electrónico', { exact: true }).fill('');
    await page
      .getByRole('button', { name: /Guardar/ })
      .filter({ visible: true })
      .click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const updated = await db.from('crm_marketing_contacts').select('*').eq('id', data!.id).single();
    expect(updated.data?.name).toBe(`${clientName} Editada`);
    expect(updated.data?.phone_normalized).toBe(`51${editedPhone}`);
    expect(updated.data?.email).toBeNull();
    await page
      .getByText(`${clientName} Editada`, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: `Archivar a ${clientName} Editada` })
      .filter({ visible: true })
      .click();
    await page.getByRole('button', { name: 'Sí, archivar' }).click();
    await expect
      .poll(
        async () =>
          (
            await db
              .from('crm_marketing_contacts')
              .select('is_archived')
              .eq('id', data!.id)
              .single()
          ).data?.is_archived,
      )
      .toBe(true);
    await page.reload();
    await expect(
      page.getByText(`${clientName} Editada`, { exact: true }).filter({ visible: true }),
    ).toHaveCount(0);
  });

  test('owner saves company information without erasing unrelated settings', async ({ page }) => {
    await login(page);
    const response = await page.request.post('/api/settings/company', {
      data: {
        companyName: 'Salon Demo Local Verificado',
        settings: { greetings: ['Hola {{nombre}}'] },
      },
    });
    expect(response.status()).toBe(200);
    const stored = await db.from('companies').select('name, settings').eq('id', companyId).single();
    expect(stored.data?.name).toBe('Salon Demo Local Verificado');
    expect(stored.data?.settings.timezone).toBe('America/Lima');
    expect(stored.data?.settings.greetings).toEqual(['Hola {{nombre}}']);
    expect((await page.request.post('/api/settings/company', { data: {} })).status()).toBe(400);
  });

  test('service create, edit and archive persist through reload', async ({ page }) => {
    const name = `Servicio Auditoría ${runId}`;
    await login(page);
    await page.goto('/dashboard/servicios');
    await page.getByRole('button', { name: /Nuevo Servicio/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nombre del Servicio *', { exact: true }).fill(name);
    await dialog.locator('input[type="number"]').first().fill('125');
    await dialog.getByLabel('Descripción').fill('Servicio de prueba local');
    await dialog.locator('input[type="file"]').setInputFiles({
      name: 'care.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1L0AAAAASUVORK5CYII=',
        'base64',
      ),
    });
    await expect(dialog.getByRole('img', { name: 'Vista previa de cuidados' })).toBeVisible();
    await expect
      .poll(async () =>
        dialog
          .getByRole('img', { name: 'Vista previa de cuidados' })
          .evaluate((image) => (image as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
    await dialog.getByRole('button', { name: 'Guardar Servicio' }).click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await page.getByRole('button', { name: `Editar ${name}`, exact: true }).click();
    await dialog.locator('input[type="number"]').first().fill('150');
    await dialog.getByRole('button', { name: 'Guardar Servicio' }).click();
    await expect(dialog).toHaveCount(0);
    const stored = await db
      .from('spa_services')
      .select('*')
      .eq('company_id', companyId)
      .eq('name', name)
      .single();
    expect(stored.data?.price).toBe(150);
    expect(stored.data?.care_image_url).toContain('/storage/v1/object/public/spa-media/');
    expect((await page.request.get(stored.data!.care_image_url)).status()).toBe(200);
    const settings = (await db.from('companies').select('settings').eq('id', companyId).single())
      .data!.settings;
    const owner = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false },
    });
    expect(
      (
        await owner.auth.signInWithPassword({
          email: 'owner-a@local.test',
          password: 'LocalTest123!',
        })
      ).error,
    ).toBeNull();
    try {
      await db
        .from('companies')
        .update({
          settings: {
            ...settings,
            auto_messages: { ...settings.auto_messages, careEnabled: true, followUpEnabled: false },
          },
        })
        .eq('id', companyId);
      const visit = await db
        .from('spa_visits')
        .insert({
          company_id: companyId,
          contact_id: '00000000-0000-4000-8000-000000000010',
          service_id: stored.data!.id,
          price_charged: 150,
          status: 'en_curso',
          visit_date: new Date().toISOString(),
        })
        .select()
        .single();
      expect(visit.error).toBeNull();
      const completed = await owner.rpc('rpc_complete_visit_with_payment', {
        p_visit_id: visit.data!.id,
        p_initial_payment: 150,
        p_payment_method: 'efectivo',
        p_payment_date: new Date().toISOString(),
        p_idempotency_key: `care-image-${runId}`,
      });
      expect(completed.error).toBeNull();
      const outbox = await db
        .from('crm_wa_queue')
        .select('media_url')
        .eq('visit_id', visit.data!.id)
        .eq('media_url', stored.data!.care_image_url);
      expect(outbox.error).toBeNull();
      expect(outbox.data).toHaveLength(1);
    } finally {
      await db.from('companies').update({ settings }).eq('id', companyId);
    }

    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: `Archivar ${name}`, exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('spa_services').select('is_active').eq('id', stored.data!.id).single())
            .data?.is_active,
      )
      .toBe(false);
    await page.reload();
    await expect(page.getByRole('button', { name: `Editar ${name}`, exact: true })).toHaveCount(0);
  });

  test('staff create, assignment, weekly schedule, edit and archive work together', async ({
    page,
  }) => {
    const name = `Profesional Auditoría ${runId}`;
    await login(page);
    await page.goto('/dashboard/trabajadoras');
    await page.getByRole('button', { name: 'Nuevo Miembro' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Ej: María Pérez').fill(name);
    await dialog.getByPlaceholder('Ej: Cosmiatra').fill('Cosmiatra');
    await dialog.getByText('Servicio Demo', { exact: true }).click();
    await dialog.getByRole('button', { name: 'Guardar Trabajadora' }).click();
    await page.getByRole('button', { name: 'OK', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    const stored = await db
      .from('spa_staff')
      .select('*')
      .eq('company_id', companyId)
      .eq('name', name)
      .single();
    expect(stored.error).toBeNull();
    expect(
      (await db.from('spa_staff_services').select('*').eq('staff_id', stored.data!.id)).data,
    ).toHaveLength(1);
    expect(
      (await db.from('spa_staff_schedules').select('*').eq('staff_id', stored.data!.id)).data,
    ).toHaveLength(7);
    await page.getByRole('button', { name: `Configurar horario de ${name}` }).click();
    await expect(dialog.getByRole('heading', { name: 'Horario de Disponibilidad' })).toBeVisible();
    await dialog.getByLabel('Hora de inicio de Lunes', { exact: true }).click();
    await page.locator('.flatpickr-calendar.open .flatpickr-hour').fill('10');
    await page.locator('.flatpickr-calendar.open .flatpickr-hour').press('Tab');
    await page.keyboard.press('Escape');
    await expect(dialog.getByLabel('Hora de inicio de Lunes', { exact: true })).toHaveValue(
      '10:00',
    );
    await dialog.getByRole('button', { name: 'Guardar Horario' }).click();
    await expect(dialog).toHaveCount(0);
    expect(
      (
        await db
          .from('spa_staff_schedules')
          .select('start_time')
          .eq('staff_id', stored.data!.id)
          .eq('day_of_week', 1)
          .single()
      ).data?.start_time,
    ).toBe('10:00:00');
    await page.getByRole('button', { name: `Editar ${name}`, exact: true }).click();
    await dialog.getByPlaceholder('Ej: Cosmiatra').fill('Especialista verificada');
    await dialog.getByRole('button', { name: 'Guardar Trabajadora' }).click();
    await page.getByRole('button', { name: 'OK', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: `Archivar ${name}`, exact: true }).click();
    await page.getByRole('button', { name: /Sí,/ }).click();
    await expect
      .poll(
        async () =>
          (await db.from('spa_staff').select('is_active').eq('id', stored.data!.id).single()).data
            ?.is_active,
      )
      .toBe(false);
  });

  test('completion, partial payment, collections and client metrics agree', async ({ page }) => {
    const name = `Paciente Flujo ${runId}`;
    const contact = await db
      .from('crm_marketing_contacts')
      .insert({ company_id: companyId, name, phone: `96${runId}` })
      .select()
      .single();
    expect(contact.error).toBeNull();
    const visit = await db
      .from('spa_visits')
      .insert({
        company_id: companyId,
        contact_id: contact.data!.id,
        service_id: '00000000-0000-4000-8000-000000000020',
        visit_date: new Date().toISOString(),
        scheduled_date: new Date().toISOString(),
        price_charged: 100,
        status: 'agendado',
      })
      .select()
      .single();
    expect(visit.error).toBeNull();
    await login(page);
    await page.goto('/dashboard/atenciones');
    await page.getByPlaceholder('Nombre, DNI, celular o servicio...').fill(name);
    await page.getByRole('button', { name: 'El cliente llegó', exact: true }).click();
    await page.getByRole('button', { name: 'Finalizar y cobrar', exact: true }).click();
    await page.getByRole('button', { name: 'Abono parcial', exact: true }).click();
    await page.locator('#payment-amount').fill('40');
    await page.getByLabel('Fecha de cobro del saldo', { exact: true }).click();
    await page.locator('.flatpickr-calendar.open .flatpickr-day.today').click();
    await page.getByRole('button', { name: 'Finalizar Atención', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('spa_visits').select('payment_status').eq('id', visit.data!.id).single())
            .data?.payment_status,
      )
      .toBe('parcial');
    await page.goto('/dashboard/cobranza');
    await page.getByRole('searchbox').fill(name);
    await expect(page.locator('main')).toContainText('60.00');
    await page.getByRole('button', { name: /Registrar (pago|abono)/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Guardar pago' }).click();
    await expect
      .poll(
        async () =>
          (await db.from('spa_visits').select('payment_status').eq('id', visit.data!.id).single())
            .data?.payment_status,
      )
      .toBe('pagado');
    const payments = await db.from('spa_payments').select('amount').eq('visit_id', visit.data!.id);
    expect(payments.data).toHaveLength(2);
    expect(payments.data!.reduce((sum, payment) => sum + payment.amount, 0)).toBe(100);
    await page.goto('/dashboard/clientes');
    await page.getByRole('searchbox', { name: 'Buscar clientes' }).fill(name);
    await page.getByText(name, { exact: true }).filter({ visible: true }).first().click();
    await expect(page.getByRole('dialog')).toContainText('S/ 100');
    await page.screenshot({ path: 'test-results/verified-client-history.png', fullPage: true });
  });

  test('agenda creates a new client and books the selected Peru time', async ({ page }) => {
    const name = `Reserva Nueva ${runId}`;
    await login(page);
    await page.goto('/dashboard/agenda');
    await page.getByRole('button', { name: 'Nueva cita', exact: true }).click();
    await page.getByRole('button', { name: '+ Nuevo cliente', exact: true }).click();
    await page.getByRole('textbox', { name: 'Nombre del nuevo cliente' }).fill(name);
    await page.getByRole('textbox', { name: 'Celular del nuevo cliente' }).fill(`95${runId}`);
    await page.getByRole('combobox', { name: 'Servicio', exact: true }).click();
    await page.getByRole('option', { name: 'Servicio Demo', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('combobox', { name: 'Especialista', exact: true })
      .click();
    await page
      .getByRole('listbox')
      .getByRole('option', { name: 'Profesional Demo', exact: true })
      .click();
    const day = new Date();
    day.setDate(day.getDate() + 1);
    while ([0, 6].includes(day.getDay())) day.setDate(day.getDate() + 1);
    await page.locator('.custom-datepicker-wrapper input:visible').click();
    if (day.getMonth() !== new Date().getMonth())
      await page.locator('.flatpickr-calendar.open .flatpickr-next-month').click();
    await page
      .locator('.flatpickr-calendar.open .flatpickr-day:not(.prevMonthDay):not(.nextMonthDay)')
      .filter({ hasText: new RegExp(`^${day.getDate()}$`) })
      .click();
    const slot = page.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first();
    const time = (await slot.innerText()).trim();
    await slot.click();
    await page.getByRole('button', { name: 'Confirmar Cita', exact: true }).click();
    await expect(page.getByRole('heading', { name: '¡Cita Agendada!' })).toBeVisible();
    const contact = await db
      .from('crm_marketing_contacts')
      .select('*')
      .eq('company_id', companyId)
      .eq('name', name)
      .single();
    expect(contact.error).toBeNull();
    const visit = await db
      .from('spa_visits')
      .select('*')
      .eq('contact_id', contact.data!.id)
      .single();
    expect(visit.error).toBeNull();
    expect(
      new Intl.DateTimeFormat('es-PE', {
        timeZone: 'America/Lima',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(visit.data!.visit_date)),
    ).toBe(time);
    expect(visit.data!.staff_id).toBe('00000000-0000-4000-8000-000000000030');
    await page.screenshot({ path: 'test-results/verified-booking.png', fullPage: true });
  });

  test('employee cannot modify owner settings or enter administration', async ({ page }) => {
    await login(page, 'employee-a@local.test');
    expect(
      (
        await page.request.post('/api/settings/company', { data: { companyName: 'Forbidden' } })
      ).status(),
    ).toBe(403);
    expect(
      (await page.request.post('/api/admin/reconfigure-webhooks', { data: {} })).status(),
    ).toBe(403);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('campaign can be queued and cancelled and message editor keeps its client', async ({
    page,
  }) => {
    await login(page);
    await page.goto('/dashboard/campanas');
    await page.getByLabel('Nombre de la campaña').fill(`Campaña Auditoría ${runId}`);
    await page.getByPlaceholder('Buscar nombre o teléfono...').fill('Cliente Demo');
    await page.getByRole('row').filter({ hasText: 'Cliente Demo' }).getByRole('checkbox').click();
    await page
      .getByPlaceholder(
        'Escribe el mensaje aquí... Usa los botones de arriba para inyectar variables.',
      )
      .fill('Mensaje local de prueba.');
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Iniciar Campaña' }).click();
    await page.getByRole('button', { name: 'Sí, iniciar campaña', exact: true }).click();
    await expect(page.getByRole('heading', { name: '¡Campaña Encolada!' })).toBeVisible();
    const campaign = await db
      .from('crm_wa_campaigns')
      .select('*')
      .eq('company_id', companyId)
      .eq('name', `Campaña Auditoría ${runId}`)
      .single();
    expect(campaign.error).toBeNull();
    const message = await db
      .from('crm_wa_queue')
      .select('*')
      .eq('campaign_id', campaign.data!.id)
      .single();
    expect(message.data?.contact_id).toBe('00000000-0000-4000-8000-000000000010');
    await page.goto('/dashboard/mensajeria');
    const row = page.getByRole('row').filter({ hasText: 'Mensaje local de prueba.' });
    await expect(row).toContainText('Cliente Demo');
    await row.getByRole('button', { name: /Editar/ }).click();
    await page.getByLabel('Mensaje', { exact: true }).fill('Mensaje local editado.');
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(
      (await db.from('crm_wa_queue').select('message').eq('id', message.data!.id).single()).data
        ?.message,
    ).toBe('Mensaje local editado.');
    await page.goto('/dashboard/campanas');
    await page.getByRole('tab', { name: /En curso|Activas/ }).click();
    page.once('dialog', (dialog) => dialog.accept());
    const card = page.locator('div').filter({
      has: page.getByRole('heading', { name: `Campaña Auditoría ${runId}`, exact: true }),
    });
    await card.getByRole('button', { name: 'Cancelar', exact: true }).last().click();
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('crm_wa_queue').select('status').eq('id', message.data!.id).single()).data
            ?.status,
      )
      .toBe('cancelled');
  });

  test('configured payment methods appear in collection forms', async ({ page }) => {
    await login(page);
    await page.goto('/dashboard/configuracion');
    const methods = page.getByRole('region', { name: 'Métodos de Pago' });
    await methods.getByRole('checkbox', { name: 'Plin', exact: true }).uncheck();
    await methods.getByRole('button', { name: 'Guardar métodos de pago' }).click();
    await expect
      .poll(async () =>
        (
          await db.from('companies').select('settings').eq('id', companyId).single()
        ).data?.settings.payment_methods?.includes('plin'),
      )
      .toBe(false);
    await page.reload();
    await expect(methods.getByRole('checkbox', { name: 'Plin', exact: true })).not.toBeChecked();
    await methods.getByRole('checkbox', { name: 'Plin', exact: true }).check();
    await methods.getByRole('button', { name: 'Guardar métodos de pago' }).click();
  });

  test('anonymous API requests cannot read or mutate protected data', async ({ request }) => {
    expect((await request.get('/api/settings/company')).status()).toBe(401);
    expect(
      (
        await request.post('/api/settings/company', { data: { companyName: 'Forbidden' } })
      ).status(),
    ).toBe(401);
    expect((await request.get('/api/wa/status')).status()).toBe(401);
    expect((await request.post('/api/wa/instance', { data: {} })).status()).toBe(401);
    expect((await request.post('/api/wa/disconnect')).status()).toBe(401);
    expect((await request.post('/api/admin/reconfigure-webhooks')).status()).toBe(403);
    expect((await request.get('/api/cron/process-queue')).status()).toBe(401);
    expect((await request.get('/api/cron/cleanup-demos')).status()).toBe(401);
    expect((await request.get('/api/health?deep=1')).status()).toBe(401);
    expect((await request.get('/api/health')).status()).toBe(200);
  });

  test('WhatsApp simulated provider: link, queue receipt, duplicate webhook and unlink', async ({
    page,
  }) => {
    await login(page);
    await page.getByRole('button', { name: 'Vincular WhatsApp', exact: true }).click();
    await expect(page.getByRole('img', { name: 'Código QR para vincular WhatsApp' })).toBeVisible();
    const instanceName = `company_${companyId.replaceAll('-', '')}`;
    await page.request.post(`http://127.0.0.1:3199/fixture/open/${instanceName}`);
    const status = await page.request.get('/api/wa/status');
    expect((await status.json()).status).toBe('conectado');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Desvincular', exact: true })).toBeVisible();
    const queue = await db
      .from('crm_wa_queue')
      .insert({
        company_id: companyId,
        contact_id: '00000000-0000-4000-8000-000000000010',
        phone: '51999999999',
        message: 'Prueba local del worker',
        status: 'queued',
        message_type: 'transactional',
        priority: 1000,
        scheduled_for: new Date().toISOString(),
        next_attempt_at: new Date().toISOString(),
        idempotency_key: `local-worker-${runId}`,
      })
      .select()
      .single();
    expect(queue.error).toBeNull();
    const cronHeaders = { authorization: 'Bearer local-cron-token-for-isolated-tests' };
    expect(
      (await page.request.get('/api/cron/process-queue', { headers: cronHeaders })).status(),
    ).toBe(200);
    const delivered = await db.from('crm_wa_queue').select('*').eq('id', queue.data!.id).single();
    expect(delivered.data?.status).toBe('sent');
    expect(delivered.data?.provider_message_id).toMatch(/^local-receipt-/);
    const firstCount = (
      await (await page.request.get('http://127.0.0.1:3199/fixture/state')).json()
    ).sent;
    await page.request.get('/api/cron/process-queue', { headers: cronHeaders });
    expect(
      (await (await page.request.get('http://127.0.0.1:3199/fixture/state')).json()).sent,
    ).toBe(firstCount);
    const secret = await db
      .from('wa_webhook_secrets')
      .select('secret')
      .eq('company_id', companyId)
      .single();
    const event = {
      event: 'MESSAGES_UPSERT',
      instance: instanceName,
      data: {
        key: {
          id: `local-webhook-${runId}`,
          fromMe: false,
          remoteJid: '51999999999@s.whatsapp.net',
        },
      },
    };
    expect((await page.request.post('/api/wa/webhook', { data: event })).status()).toBe(401);
    const headers = { 'x-evolution-webhook-secret': secret.data!.secret };
    expect((await page.request.post('/api/wa/webhook', { data: event, headers })).status()).toBe(
      200,
    );
    expect(
      await (await page.request.post('/api/wa/webhook', { data: event, headers })).json(),
    ).toMatchObject({ success: true, duplicate: true });
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Desvincular', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Vincular WhatsApp', exact: true }),
    ).toBeVisible();
    expect(
      (await db.from('wa_sessions').select('status').eq('company_id', companyId).single()).data
        ?.status,
    ).toBe('desconectado');
  });

  test('public demo creates isolated anonymous tenant with external side effects disabled', async ({
    page,
  }) => {
    await page.goto('/demo');
    await page.getByPlaceholder('Ej. Valentina Ruiz').fill('Demo Local');
    await page.getByLabel('Nombre del negocio', { exact: true }).fill(`Demo Auditoría ${runId}`);
    await page.getByPlaceholder('996 552 871').fill(`94${runId}`);
    await page.getByPlaceholder('Ej. Manicure y pedicure').fill('Belleza');
    await page.getByRole('button', { name: /demo/i }).click();
    await expect(page.getByRole('heading', { name: 'Tu negocio, de un vistazo' })).toBeVisible();
    const company = await db
      .from('companies')
      .select('*')
      .eq('name', `Demo Auditoría ${runId}`)
      .single();
    expect(company.data?.is_demo).toBe(true);
    expect((await page.request.post('/api/wa/instance', { data: {} })).status()).toBe(403);
    expect(
      (
        await page.request.post('/api/settings/company', { data: { companyName: 'Forbidden' } })
      ).status(),
    ).toBe(403);
    const lead = await db
      .from('demo_leads')
      .select('*')
      .eq('company_id', company.data!.id)
      .single();
    expect(lead.data?.phone).toBe(`5194${runId}`);
    expect(
      (await db.from('wa_sessions').select('*').eq('company_id', company.data!.id)).data,
    ).toHaveLength(0);
  });

  test('password recovery email, new password and sign out work end to end locally', async ({
    page,
  }) => {
    const email = `recovery-${runId}@local.test`;
    const created = await db.auth.admin.createUser({
      email,
      password: 'LocalTest123!',
      email_confirm: true,
    });
    expect(created.error).toBeNull();
    expect(
      (
        await db.rpc('rpc_provision_tenant_for_user', {
          p_user_id: created.data.user!.id,
          p_company_name: `Recovery ${runId}`,
          p_owner_name: 'Owner Recovery',
        })
      ).error,
    ).toBeNull();
    await page.goto('/recuperar-password');
    await page.locator('input[type="email"]').fill(email);
    await page.getByRole('button', { name: 'Enviar Enlace de Recuperación' }).click();
    await expect(page.getByRole('heading', { name: '¡Correo enviado!' })).toBeVisible();
    let messageId = '';
    await expect
      .poll(async () => {
        const mailbox = await (
          await page.request.get(
            `http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
          )
        ).json();
        messageId = mailbox.messages?.[0]?.ID ?? '';
        return Boolean(messageId);
      })
      .toBe(true);
    const mail = await (
      await page.request.get(`http://127.0.0.1:54324/api/v1/message/${messageId}`)
    ).json();
    const href = String(mail.HTML).match(/href="([^"]*\/auth\/v1\/verify[^"]*)"/)?.[1];
    expect(href).toBeTruthy();
    await page.goto(href!.replaceAll('&amp;', '&'));
    await expect(
      page
        .getByRole('heading', { name: 'Nueva contraseña', exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    await page.locator('input[type="password"]').nth(0).fill('NewLocalPass123!');
    await page.locator('input[type="password"]').nth(1).fill('NewLocalPass123!');
    await page.getByRole('button', { name: 'Actualizar y Entrar' }).click();
    await expect(page.getByRole('heading', { name: 'Tu negocio, de un vistazo' })).toBeVisible();
    await page.getByRole('button', { name: /Opciones de mi cuenta/ }).click();
    await page.getByRole('menuitem', { name: 'Cerrar sesión', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await login(page, email, 'NewLocalPass123!');
  });

  test('superadmin provisions an actual tenant and owner who can sign in', async ({
    page,
    browser,
  }) => {
    await login(page, 'superadmin@local.test');
    await page.getByRole('button', { name: 'Añadir Nuevo Cliente' }).click();
    await page.getByLabel('Nombre de Empresa').fill(`Empresa Auditoría Local ${runId}`);
    await page.getByLabel(/Nombre del Dueño/).fill('Dueña de Prueba');
    await page.getByLabel(/Correo de Acceso/).fill(`provisioned-${runId}@local.test`);
    await page.getByLabel('Contraseña Inicial').fill('LocalTest123!');
    await page.getByRole('button', { name: 'Crear Cuenta de Cliente' }).click();
    await expect(page.getByText(/Cliente creado/)).toBeVisible();
    const { data, error } = await db
      .from('companies')
      .select('*')
      .eq('name', `Empresa Auditoría Local ${runId}`)
      .single();
    expect(error).toBeNull();
    expect(data?.status).toBe('activa');
    expect(data?.is_demo).toBe(false);
    const profile = await db
      .from('profiles')
      .select('role, company_id')
      .eq('company_id', data!.id)
      .single();
    expect(profile.data?.role).toBe('owner');
    const ctx = await browser.newContext();
    const owner = await ctx.newPage();
    await login(owner, `provisioned-${runId}@local.test`);
    await expect(owner.locator('body')).toContainText(`Empresa Auditoría Local ${runId}`);
    await page.getByTitle(`Editar suscripción de Empresa Auditoría Local ${runId}`).click();
    await page
      .getByRole('dialog')
      .getByRole('combobox', { name: 'Estado del servicio' })
      .press('ArrowDown');
    await page.getByRole('option', { name: 'Suspendida (Bloqueado)' }).click();
    await page.getByRole('button', { name: 'Guardar Cambios', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await owner.reload();
    await expect(
      owner.getByRole('heading', { name: 'Acceso Bloqueado por Suscripción' }),
    ).toBeVisible();
    expect(
      (
        await owner.request.post('/api/settings/company', { data: { companyName: 'Blocked' } })
      ).status(),
    ).toBe(403);
    await page.getByTitle(`Editar suscripción de Empresa Auditoría Local ${runId}`).click();
    await page
      .getByRole('dialog')
      .getByRole('combobox', { name: 'Estado del servicio' })
      .press('ArrowDown');
    await page.getByRole('option', { name: 'Activa (Conectado)' }).click();
    await page.getByRole('button', { name: 'Guardar Cambios', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await owner.reload();
    await expect(owner.getByRole('heading', { name: 'Tu negocio, de un vistazo' })).toBeVisible();
    await page.screenshot({ path: 'test-results/verified-superadmin.png', fullPage: true });
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByTitle(`Cancelar acceso de Empresa Auditoría Local ${runId}`).click();
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('companies').select('status').eq('id', data!.id).single()).data?.status,
      )
      .toBe('cancelada');
    expect((await db.from('profiles').select('*').eq('company_id', data!.id)).data).toHaveLength(1);
    await ctx.close();
  });

  test('superadmin edits demo templates, qualifies a lead and purges only that sandbox', async ({
    page,
  }) => {
    const anonymous = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false },
    });
    const identity = await anonymous.auth.signInAnonymously();
    expect(identity.error).toBeNull();
    const prepared = await db.rpc('rpc_create_demo_from_lead', {
      p_template_company_id: '3c3cb849-06c8-4250-b4cf-9375422684a6',
      p_user_id: identity.data.user!.id,
      p_business_name: `Demo Admin ${runId}`,
      p_contact_name: 'Contacto Local',
      p_phone: `93${runId}`,
      p_industry: 'Belleza',
      p_whatsapp_consent: true,
    });
    expect(prepared.error).toBeNull();
    const company = await db
      .from('companies')
      .select('id')
      .eq('name', `Demo Admin ${runId}`)
      .single();
    await login(page, 'superadmin@local.test');
    await page.getByRole('button', { name: /Cuentas demo/ }).click();
    await page.locator('summary').filter({ hasText: 'Mensajes automáticos de la demo' }).click();
    const template = page.getByRole('textbox', { name: 'Contenido de Explicación inmediata' });
    const original = await template.inputValue();
    const content = 'Mensaje de demostración verificado en el entorno local.';
    await template.fill(content);
    await page.getByRole('button', { name: 'Guardar mensaje', exact: true }).first().click();
    await expect
      .poll(
        async () =>
          (
            await db
              .from('demo_message_templates')
              .select('message_template')
              .eq('template_key', 'immediate_info')
              .single()
          ).data?.message_template,
      )
      .toBe(content);
    await template.fill(original);
    await page.getByRole('button', { name: 'Guardar mensaje', exact: true }).first().click();
    await page
      .getByPlaceholder('Buscar por empresa, contacto, teléfono o rubro...')
      .fill(`Demo Admin ${runId}`);
    const status = page.getByRole('combobox', { name: `Estado comercial de Demo Admin ${runId}` });
    await status.click();
    await page.getByRole('option', { name: 'Cliente', exact: true }).click();
    await expect
      .poll(
        async () =>
          (
            await db
              .from('demo_leads')
              .select('lead_status')
              .eq('company_id', company.data!.id)
              .single()
          ).data?.lead_status,
      )
      .toBe('client');
    await status.click();
    await page.getByRole('option', { name: 'Descartado', exact: true }).click();
    await expect
      .poll(
        async () =>
          (
            await db
              .from('demo_leads')
              .select('lead_status')
              .eq('company_id', company.data!.id)
              .single()
          ).data?.lead_status,
      )
      .toBe('declined');
    await page.getByTitle(`Eliminar demo Demo Admin ${runId}`).click();
    await page.getByRole('button', { name: 'Sí, eliminar permanentemente', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.from('companies').select('id').eq('id', company.data!.id)).data?.length,
      )
      .toBe(0);
    expect((await db.from('companies').select('id').eq('id', companyId)).data).toHaveLength(1);
    await expect
      .poll(
        async () => (await db.auth.admin.getUserById(identity.data.user!.id)).data.user?.id ?? null,
      )
      .toBeNull();
  });
});
