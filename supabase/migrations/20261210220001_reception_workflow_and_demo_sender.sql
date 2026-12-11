-- Reception uses an explicit arrival, never the calendar date as attendance.
begin;
create or replace function public.rpc_check_in_visit(p_visit_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid; v_visit public.spa_visits%rowtype;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode='42501'; end if;
  select company_id into v_company from public.profiles where id=auth.uid();
  if not exists(select 1 from public.companies where id=v_company and status='activa' and subscription_end_at>now()) then raise exception 'La empresa no tiene acceso activo' using errcode='42501'; end if;
  select * into v_visit from public.spa_visits where id=p_visit_id and company_id=v_company for update;
  if not found then raise exception 'Atención no encontrada' using errcode='42501'; end if;
  if v_visit.status='en_curso' then return jsonb_build_object('success',true,'status','en_curso'); end if;
  if v_visit.status<>'agendado' then raise exception 'Solo se puede recibir una cita pendiente'; end if;
  if (v_visit.visit_date at time zone 'America/Lima')::date > (now() at time zone 'America/Lima')::date then
    raise exception 'La cita es de otro día. Reprograma la fecha antes de registrar la llegada';
  end if;
  update public.spa_visits set status='en_curso' where id=p_visit_id and company_id=v_company;
  return jsonb_build_object('success',true,'status','en_curso','visit_id',p_visit_id);
end;
$$;
revoke all on function public.rpc_check_in_visit(uuid) from public,anon;
grant execute on function public.rpc_check_in_visit(uuid) to authenticated;

-- A new reservation after rescheduling must go back to reception.
create or replace function public.rpc_reschedule_visit(
  p_visit_id uuid,
  p_new_date timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor_id uuid := (select auth.uid());
  v_company_id uuid;
  v_visit public.spa_visits%rowtype;
  v_duration integer;
begin
  if v_actor_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_new_date is null or p_new_date < now() then
    raise exception 'La nueva fecha es obligatoria';
  end if;

  select p.company_id
    into v_company_id
    from public.profiles p
   where p.id = v_actor_id;

  if v_company_id is null then
    raise exception 'Not authorized';
  end if;

  if not exists (
    select 1
      from public.companies c
     where c.id = v_company_id
       and c.status = 'activa'
       and c.subscription_end_at > now()
  ) then
    raise exception 'La empresa no tiene acceso activo';
  end if;

  select *
    into v_visit
    from public.spa_visits v
   where v.id = p_visit_id
     and v.company_id = v_company_id
   for update;

  if not found then
    raise exception 'Atención no encontrada';
  end if;

  if v_visit.status in ('completado', 'cancelado', 'no_asistio') then
    raise exception 'No se puede reprogramar una atención en estado %', v_visit.status;
  end if;

  v_duration := coalesce(v_visit.duration_minutes, 60);

  if v_visit.staff_id is not null then
    perform 1
      from public.spa_staff s
     where s.id = v_visit.staff_id
       and s.company_id = v_company_id
       and coalesce(s.is_active, true)
     for update;

    if not found then
      raise exception 'El personal asignado ya no existe o está inactivo';
    end if;

    if public.check_visit_overlap(
      v_visit.staff_id,
      p_new_date,
      v_duration,
      p_visit_id
    ) then
      raise exception 'El especialista ya tiene una cita que se cruza con ese horario';
    end if;
  end if;

  update public.spa_visits
     set visit_date = p_new_date,
         scheduled_date = p_new_date,
         status = 'agendado'
   where id = p_visit_id
     and company_id = v_company_id;

  return jsonb_build_object(
    'success', true,
    'visit_id', p_visit_id,
    'new_date', p_new_date
  );
end;
$function$;

create table if not exists public.platform_demo_settings (
  singleton boolean primary key default true check(singleton),
  sender_company_id uuid references public.companies(id) on delete set null,
  messages_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.platform_demo_settings enable row level security;
revoke all on public.platform_demo_settings from public,anon,authenticated;
grant select,insert,update on public.platform_demo_settings to service_role;
insert into public.platform_demo_settings(singleton,sender_company_id)
values (true,(select id from public.companies where id='3c3cb849-06c8-4250-b4cf-9375422684a6')) on conflict(singleton) do nothing;

create or replace function public.rpc_create_demo_from_lead(
  p_template_company_id uuid,
  p_user_id uuid,
  p_business_name text,
  p_contact_name text,
  p_phone text,
  p_industry text,
  p_whatsapp_consent boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_clone jsonb;
  v_sender_company_id uuid;
  v_delivery_enabled boolean := false;
  v_sender_connected boolean := false;
  v_company_id uuid;
  v_phone text;
  v_welcome_queue_id uuid;
  v_info_queue_id uuid;
  v_follow_up_queue_id uuid;
  v_welcome_message text;
  v_info_message text;
  v_follow_up_message text;
  v_info_scheduled_at timestamptz;
  v_follow_up_scheduled_at timestamptz;
  v_info_enabled boolean := true;
  v_follow_up_enabled boolean := true;
begin
  if not exists (
    select 1
      from auth.users
     where id = p_user_id
       and is_anonymous is true
  ) then
    raise exception 'La demo requiere un usuario anónimo válido.'
      using errcode = '42501';
  end if;

  if nullif(pg_catalog.btrim(p_business_name), '') is null
     or pg_catalog.char_length(pg_catalog.btrim(p_business_name)) not between 2 and 120 then
    raise exception 'El nombre del negocio no es válido.';
  end if;
  if nullif(pg_catalog.btrim(p_contact_name), '') is null
     or pg_catalog.char_length(pg_catalog.btrim(p_contact_name)) not between 2 and 120 then
    raise exception 'El nombre de contacto no es válido.';
  end if;
  if nullif(pg_catalog.btrim(p_industry), '') is null
     or pg_catalog.char_length(pg_catalog.btrim(p_industry)) not between 2 and 120 then
    raise exception 'El rubro no es válido.';
  end if;
  if not p_whatsapp_consent then
    raise exception 'Debes autorizar el mensaje de demostración por WhatsApp.';
  end if;

  select sender_company_id,messages_enabled into v_sender_company_id,v_delivery_enabled
    from public.platform_demo_settings where singleton=true;
  select exists(select 1 from public.wa_sessions w join public.companies c on c.id=w.company_id
    where w.company_id=v_sender_company_id and w.status='conectado'
      and nullif(w.evolution_instance_name,'') is not null
      and c.status='activa' and c.subscription_end_at>now() and c.is_demo=false)
    into v_sender_connected;
  v_phone := public.normalize_peru_phone(p_phone);

  if exists (
    select 1
      from public.demo_leads
     where phone = v_phone
       and created_at > now() - interval '24 hours'
  ) then
    raise exception 'Este número ya solicitó una demo durante las últimas 24 horas.'
      using errcode = 'P0001';
  end if;

  select public.rpc_clone_demo_company(p_template_company_id)
    into v_clone;
  v_company_id := (v_clone->>'new_company_id')::uuid;

  if v_company_id is null then
    raise exception 'No se pudo crear la empresa demo.';
  end if;

  update public.companies
     set name = pg_catalog.btrim(p_business_name),
         settings = coalesce(settings, '{}'::jsonb)
           || pg_catalog.jsonb_build_object(
             'demo_industry', pg_catalog.btrim(p_industry),
             'demo_sandbox', true
           ),
         subscription_end_at = now() + interval '24 hours'
   where id = v_company_id;

  delete from public.wa_sessions
   where company_id = v_company_id;

  insert into public.profiles (id, company_id, role, full_name)
  values (
    p_user_id,
    v_company_id,
    'owner',
    pg_catalog.btrim(p_contact_name)
  )
  on conflict (id) do update
     set company_id = excluded.company_id,
         role = excluded.role,
         full_name = excluded.full_name;

  v_welcome_message := pg_catalog.format(
    'Hola %s 👋 Gracias por visitarnos en %s y realizarte el servicio de laceado brasileño. Estás probando la demo interactiva de Renova CRM.',
    pg_catalog.btrim(p_contact_name),
    pg_catalog.btrim(p_business_name)
  );

  select
    message_template,
    now() + pg_catalog.make_interval(secs => delay_seconds),
    enabled
    into v_info_message, v_info_scheduled_at, v_info_enabled
    from public.demo_message_templates
   where template_key = 'immediate_info';

  select
    message_template,
    now() + pg_catalog.make_interval(secs => delay_seconds),
    enabled
    into v_follow_up_message, v_follow_up_scheduled_at, v_follow_up_enabled
    from public.demo_message_templates
   where template_key = 'day_five_follow_up';

  v_info_message := pg_catalog.replace(
    pg_catalog.replace(
      coalesce(v_info_message, ''),
      '{{nombre}}',
      pg_catalog.btrim(p_contact_name)
    ),
    '{{negocio}}',
    pg_catalog.btrim(p_business_name)
  );

  v_follow_up_message := pg_catalog.replace(
    pg_catalog.replace(
      pg_catalog.replace(
        pg_catalog.replace(
          coalesce(v_follow_up_message, ''),
          '{{nombre}}',
          pg_catalog.btrim(p_contact_name)
        ),
        '{{negocio}}',
        pg_catalog.btrim(p_business_name)
      ),
      '{{precio_oferta}}',
      '99'
    ),
    '{{precio_regular}}',
    '159'
  );

  if v_delivery_enabled and v_sender_connected then
  insert into public.crm_wa_queue (
    company_id,
    phone,
    message,
    status,
    scheduled_for,
    next_attempt_at,
    idempotency_key,
    message_type,
    priority
  )
  values (
    v_sender_company_id,
    v_phone,
    v_welcome_message,
    'queued',
    now(),
    now(),
    'demo-welcome:' || v_company_id::text,
    'transactional',
    250
  )
  returning id into v_welcome_queue_id;

  if v_info_enabled and nullif(pg_catalog.btrim(v_info_message), '') is not null then
    insert into public.crm_wa_queue (
      company_id,
      phone,
      message,
      status,
      scheduled_for,
      next_attempt_at,
      idempotency_key,
      message_type,
      priority
    )
    values (
      v_sender_company_id,
      v_phone,
      v_info_message,
      'queued',
      v_info_scheduled_at,
      v_info_scheduled_at,
      'demo-info:' || v_company_id::text,
      'transactional',
      245
    )
    returning id into v_info_queue_id;
  end if;

  if v_follow_up_enabled and nullif(pg_catalog.btrim(v_follow_up_message), '') is not null then
    insert into public.crm_wa_queue (
      company_id,
      phone,
      message,
      status,
      scheduled_for,
      next_attempt_at,
      idempotency_key,
      message_type,
      priority
    )
    values (
      v_sender_company_id,
      v_phone,
      v_follow_up_message,
      'queued',
      v_follow_up_scheduled_at,
      v_follow_up_scheduled_at,
      'demo-follow-up:' || v_company_id::text,
      'transactional',
      180
    )
    returning id into v_follow_up_queue_id;
  end if;

  end if;

  insert into public.demo_leads (
    company_id,
    auth_user_id,
    business_name,
    contact_name,
    phone,
    industry,
    whatsapp_consent,
    whatsapp_consented_at,
    welcome_queue_id,
    info_queue_id,
    follow_up_queue_id,
    lead_status
  )
  values (
    v_company_id,
    p_user_id,
    pg_catalog.btrim(p_business_name),
    pg_catalog.btrim(p_contact_name),
    v_phone,
    pg_catalog.btrim(p_industry),
    true,
    now(),
    v_welcome_queue_id,
    v_info_queue_id,
    v_follow_up_queue_id,
    'demo'
  );

  return pg_catalog.jsonb_build_object(
    'success', true,
    'company_id', v_company_id,
    'welcome_queued', v_welcome_queue_id is not null,
    'message_delivery', case when not coalesce(v_delivery_enabled,false) then 'disabled' when not v_sender_connected then 'sender_disconnected' else 'queued' end,
    'messages_queued', 1 + case when v_info_queue_id is null then 0 else 1 end,
    'follow_up_scheduled_for', v_follow_up_scheduled_at
  );
end;
$function$;

-- Keep historical close-and-pay all-or-nothing, including new client creation.
create or replace function public.rpc_register_visit_with_payment(
  p_visit jsonb, p_payment jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_registered jsonb; v_completed jsonb;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode='42501'; end if;
  v_registered := public.rpc_register_visit(
    p_contact_id => nullif(p_visit->>'contact_id','')::uuid,
    p_new_contact => p_visit->'new_contact',
    p_service_id => (p_visit->>'service_id')::uuid,
    p_staff_id => nullif(p_visit->>'staff_id','')::uuid,
    p_visit_date => (p_visit->>'scheduled_date')::timestamptz,
    p_price_charged => (p_visit->>'price_charged')::numeric,
    p_notes => p_visit->>'notes',p_status => 'en_curso'
  );
  v_completed := public.rpc_complete_visit_with_payment(
    p_visit_id => (v_registered->>'visit_id')::uuid,
    p_initial_payment => coalesce((p_payment->>'initial_payment')::numeric,0),
    p_payment_method => p_payment->>'payment_method',
    p_payment_date => coalesce((p_payment->>'payment_date')::timestamptz,now()),
    p_operation_reference => p_payment->>'operation_reference',
    p_idempotency_key => p_payment->>'idempotency_key',
    p_is_credit => coalesce((p_payment->>'is_credit')::boolean,false),
    p_debt_due_date => nullif(p_payment->>'debt_due_date','')::date,
    p_notes => p_visit->>'notes'
  );
  return v_completed;
end;
$$;
revoke all on function public.rpc_register_visit_with_payment(jsonb,jsonb) from public,anon;
grant execute on function public.rpc_register_visit_with_payment(jsonb,jsonb) to authenticated;
create or replace function public.validate_visit_paid_balance()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.price_charged < (select coalesce(sum(amount),0) from public.spa_payments where visit_id=new.id and company_id=new.company_id) then
    raise exception 'El precio no puede ser menor a los pagos ya registrados';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_visit_paid_balance() from public,anon,authenticated;
drop trigger if exists validate_visit_paid_balance on public.spa_visits;
create trigger validate_visit_paid_balance before update of price_charged on public.spa_visits
for each row execute function public.validate_visit_paid_balance();
-- Due dates are calendar dates in Peru, not midnight UTC. Preserve existing historical timestamps.
create or replace function public.rpc_complete_visit(
  p_visit_id uuid,
  p_payment_method text default null,
  p_is_credit boolean default false,
  p_initial_payment numeric default 0,
  p_debt_due_date date default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_company_id uuid;
  v_visit public.spa_visits%rowtype;
  v_contact public.crm_marketing_contacts%rowtype;
  v_service public.spa_services%rowtype;
  v_settings jsonb;
  v_auto jsonb;
  v_total_paid numeric;
  v_completion_payment_exists boolean;
  v_effective_add_payment numeric;
  v_payment_status text;
  v_debt_due_date date;
  v_messages_queued integer := 0;
  v_name text;
  v_care_template text;
  v_instructions_template text;
  v_followup_template text;
  v_message text;
  v_scheduled_at timestamptz;
  v_care_enabled boolean;
  v_followup_enabled boolean;
begin
  if v_actor_id is null then raise exception 'Not authenticated'; end if;
  select company_id into v_company_id
    from public.profiles
   where id = v_actor_id;
  if v_company_id is null then raise exception 'Not authorized'; end if;
  if p_initial_payment < 0 then raise exception 'El abono no puede ser negativo'; end if;
  if p_initial_payment > 0 and nullif(trim(p_payment_method), '') is null then
    raise exception 'El método de pago es obligatorio';
  end if;
  select *
    into v_visit
    from public.spa_visits
   where id = p_visit_id
     and company_id = v_company_id
   for update;
  if not found then raise exception 'Atención no encontrada'; end if;
  if v_visit.status in ('cancelado', 'no_asistio') then
    raise exception 'No se puede completar una atención cancelada';
  end if;
  select * into v_contact
    from public.crm_marketing_contacts
   where id = v_visit.contact_id
     and company_id = v_company_id;
  if not found then raise exception 'Contacto no encontrado'; end if;
  select * into v_service
    from public.spa_services
   where id = v_visit.service_id
     and company_id = v_company_id;
  if not found then raise exception 'Servicio no encontrado'; end if;
  -- Calcular pagos acumulados actuales
  select coalesce(sum(amount), 0)
    into v_total_paid
    from public.spa_payments
   where visit_id = p_visit_id
     and company_id = v_company_id;
  -- Comprobar si ya se registró el pago de finalización de esta atención (idempotencia)
  select exists (
    select 1
      from public.spa_payments
     where company_id = v_company_id
       and idempotency_key = 'visit:' || p_visit_id::text || ':completion'
  ) into v_completion_payment_exists;
  -- Determinar el abono adicional efectivo para la validación
  v_effective_add_payment := case
    when v_completion_payment_exists then 0
    else coalesce(p_initial_payment, 0)
  end;
  -- Validar que el pago acumulado total no excede el precio
  if v_total_paid + v_effective_add_payment > coalesce(v_visit.price_charged, 0) then
    raise exception 'El abono excede el precio de la atención';
  end if;
  if p_initial_payment > 0 then
    insert into public.spa_payments (
      company_id,
      visit_id,
      amount,
      payment_method,
      payment_date,
      notes,
      source,
      idempotency_key
    )
    values (
      v_company_id,
      p_visit_id,
      p_initial_payment,
      trim(p_payment_method),
      now(),
      nullif(trim(p_notes), ''),
      'visit_completion',
      'visit:' || p_visit_id::text || ':completion'
    )
    on conflict (company_id, idempotency_key)
      where idempotency_key is not null
    do nothing;
  end if;
  -- Recalcular total pagado exacto tras inserción idempotente
  select coalesce(sum(amount), 0)
    into v_total_paid
    from public.spa_payments
   where visit_id = p_visit_id
     and company_id = v_company_id;
  v_payment_status := case
    when v_total_paid >= coalesce(v_visit.price_charged, 0) then 'pagado'
    when v_total_paid > 0 then 'parcial'
    else 'pendiente'
  end;
  v_debt_due_date := case
    when p_is_credit and v_payment_status <> 'pagado' then p_debt_due_date
    else null
  end;
  if p_is_credit and v_payment_status <> 'pagado' and v_debt_due_date is null then
    raise exception 'La fecha de deuda es obligatoria';
  end if;
  update public.spa_visits
     set status = 'completado',
         completed_at = coalesce(completed_at, now()),
         payment_status = v_payment_status,
         debt_due_date = case when v_debt_due_date is null then null else (v_debt_due_date::timestamp at time zone 'America/Lima') end,
         notes = coalesce(nullif(trim(p_notes), ''), notes)
   where id = p_visit_id;
  update public.crm_marketing_contacts contact
     set total_visits = metrics.total_visits,
         total_spent = metrics.total_spent,
         last_visit_date = metrics.last_visit_date,
         updated_at = now()
    from (
      select count(*)::integer as total_visits,
             coalesce(sum(price_charged), 0) as total_spent,
             max(coalesce(completed_at, visit_date, scheduled_date)) as last_visit_date
        from public.spa_visits
       where contact_id = v_visit.contact_id
         and company_id = v_company_id
         and status = 'completado'
    ) metrics
   where contact.id = v_visit.contact_id
     and contact.company_id = v_company_id;
  perform public.rpc_recalculate_customer_segment(v_visit.contact_id);
  select settings into v_settings
    from public.companies
   where id = v_company_id;
  v_auto := coalesce(v_settings->'auto_messages', '{}'::jsonb);
  v_care_enabled := case lower(coalesce(v_auto->>'careEnabled', 'false'))
    when 'false' then false else true end;
  v_followup_enabled := case lower(coalesce(v_auto->>'followUpEnabled', 'false'))
    when 'false' then false else true end;
  v_name := coalesce(nullif(trim(v_contact.name), ''), 'cliente');
  if v_contact.phone is not null and trim(v_contact.phone) <> '' then
    v_care_template := coalesce(
      nullif(v_auto->>'careTemplate', ''),
      'Hola {{nombre}}, gracias por visitarnos hoy. Esperamos que hayas disfrutado tu servicio de {{servicio}}.'
    );
    v_instructions_template := coalesce(
      nullif(v_auto->>'careInstructionsTemplate', ''),
      'Cuidados para {{servicio}}: {{cuidados}}'
    );
    v_followup_template := coalesce(
      nullif(v_auto->>'followUpTemplate', ''),
      'Hola {{nombre}}, ¿cómo sigues después de tu servicio de {{servicio}} hace {{dias}} días?'
    );
    if v_care_enabled then
      v_message := replace(replace(v_care_template, '{{nombre}}', v_name), '{{servicio}}', v_service.name);
      insert into public.crm_wa_queue (
        company_id, visit_id, contact_id, phone, message, status,
        scheduled_for, next_attempt_at, idempotency_key, message_type, priority
      )
      values (
        v_company_id, p_visit_id, v_contact.id,
        regexp_replace(v_contact.phone, '[^0-9]', '', 'g'),
        v_message, 'queued', now(), now(),
        'visit:' || p_visit_id::text || ':care', 'transactional', 200
      )
      on conflict (company_id, idempotency_key) do nothing;
      get diagnostics v_messages_queued = row_count;
      if nullif(trim(v_service.care_instructions), '') is not null
         or nullif(trim(v_service.care_image_url), '') is not null then
        v_message := replace(
          replace(
            replace(v_instructions_template, '{{nombre}}', v_name),
            '{{servicio}}', v_service.name
          ),
          '{{cuidados}}', coalesce(v_service.care_instructions, '')
        );
        v_scheduled_at := now() + interval '5 seconds';
        insert into public.crm_wa_queue (
          company_id, visit_id, contact_id, phone, message, media_url, status,
          scheduled_for, next_attempt_at, idempotency_key, message_type, priority
        )
        values (
          v_company_id, p_visit_id, v_contact.id,
          regexp_replace(v_contact.phone, '[^0-9]', '', 'g'),
          v_message, v_service.care_image_url, 'queued',
          v_scheduled_at, v_scheduled_at,
          'visit:' || p_visit_id::text || ':care-instructions',
          'transactional', 200
        )
        on conflict (company_id, idempotency_key) do nothing;
        v_messages_queued := v_messages_queued + case when found then 1 else 0 end;
      end if;
    end if;
    if v_followup_enabled and coalesce(v_service.duration_days, 0) > 0 then
      v_message := replace(
        replace(
          replace(v_followup_template, '{{nombre}}', v_name),
          '{{servicio}}', v_service.name
        ),
        '{{dias}}', v_service.duration_days::text
      );
      v_scheduled_at := now() + make_interval(days => v_service.duration_days);
      insert into public.crm_wa_queue (
        company_id, visit_id, contact_id, phone, message, status,
        scheduled_for, next_attempt_at, idempotency_key, message_type, priority
      )
      values (
        v_company_id, p_visit_id, v_contact.id,
        regexp_replace(v_contact.phone, '[^0-9]', '', 'g'),
        v_message, 'queued', v_scheduled_at, v_scheduled_at,
        'visit:' || p_visit_id::text || ':follow-up',
        'transactional', 200
      )
      on conflict (company_id, idempotency_key) do nothing;
      v_messages_queued := v_messages_queued + case when found then 1 else 0 end;
    end if;
  end if;
  insert into public.spa_visit_events (
    company_id, visit_id, event_type, actor_id, payload
  )
  values (
    v_company_id,
    p_visit_id,
    'completed',
    v_actor_id,
    jsonb_build_object(
      'payment_status', v_payment_status,
      'initial_payment', p_initial_payment,
      'messages_queued', v_messages_queued
    )
  )
  on conflict (visit_id, event_type) do nothing;
  return jsonb_build_object(
    'success', true,
    'visit_id', p_visit_id,
    'payment_status', v_payment_status,
    'total_paid', v_total_paid,
    'messages_queued', v_messages_queued
  );
end;
$$;
-- This bucket also carries campaign PDF, video and recorded audio. Keep the shared contract.
update storage.buckets set file_size_limit=16777216,
  allowed_mime_types=array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','audio/*','application/pdf']
where id='spa-media';
notify pgrst,'reload schema';
commit;
