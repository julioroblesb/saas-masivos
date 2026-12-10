-- Corrections found by the real local business journey tests.
begin;

-- New local/hosted databases no longer auto-expose new tables. RLS still
-- determines every tenant row; privileged operational tables stay server-only.
grant usage on schema public to authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select on public.companies, public.profiles, public.crm_marketing_contacts,
  public.crm_wa_campaigns, public.crm_wa_queue, public.spa_services,
  public.spa_staff, public.spa_staff_services, public.spa_staff_schedules,
  public.spa_staff_blocks, public.spa_visits, public.spa_payments,
  public.spa_follow_ups, public.wa_sessions to authenticated;
grant insert, update, delete on public.spa_services, public.spa_staff,
  public.spa_staff_services, public.spa_staff_schedules, public.spa_staff_blocks
  to authenticated;
grant insert on public.spa_visits to authenticated;
grant update on public.crm_wa_queue to authenticated;

create or replace function public.rpc_add_visit_payment(
  p_visit_id uuid,
  p_amount numeric,
  p_payment_method text,
  p_idempotency_key text,
  p_payment_date timestamptz default now(),
  p_operation_reference text default null,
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
  v_price numeric;
  v_total_paid numeric;
  v_payment_status text;
  v_payment_method text := lower(btrim(p_payment_method));
  v_payment_date timestamptz := coalesce(p_payment_date, now());
  v_operation_reference text := nullif(btrim(p_operation_reference), '');
  v_payment_id uuid;
  v_inserted boolean := false;
  v_existing public.spa_payments%rowtype;
  v_visit_status text;
begin
  if v_actor_id is null then raise exception 'Not authenticated'; end if;
  if p_amount <= 0 then raise exception 'El pago debe ser mayor que cero'; end if;
  if v_payment_method not in ('efectivo', 'yape', 'plin', 'transferencia', 'tarjeta') then
    raise exception 'Método de pago no válido';
  end if;
  if v_payment_method <> 'efectivo'
     and (v_operation_reference is null or char_length(v_operation_reference) not between 3 and 120) then
    raise exception 'El número de operación es obligatorio';
  end if;
  if v_payment_date > now() + interval '5 minutes' then
    raise exception 'La fecha del pago no puede estar en el futuro';
  end if;
  if p_idempotency_key is null or char_length(btrim(p_idempotency_key)) not between 1 and 200 then
    raise exception 'Clave de idempotencia inválida';
  end if;
  if p_notes is not null and char_length(p_notes) > 500 then
    raise exception 'La nota del pago es demasiado extensa';
  end if;

  select company_id
    into v_company_id
    from public.profiles
   where id = v_actor_id;
  if v_company_id is null then raise exception 'Not authorized'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_company_id::text || p_idempotency_key, 0));

  select price_charged, status
    into v_price, v_visit_status
    from public.spa_visits
   where id = p_visit_id
     and company_id = v_company_id
   for update;
  if not found then raise exception 'Atención no encontrada'; end if;
  if v_visit_status in ('cancelado', 'no_asistio') then
    raise exception 'No se pueden registrar pagos en una atención cancelada';
  end if;
  select * into v_existing from public.spa_payments
   where company_id = v_company_id and idempotency_key = btrim(p_idempotency_key);
  if found and (v_existing.visit_id is distinct from p_visit_id
      or v_existing.amount is distinct from p_amount
      or v_existing.payment_method is distinct from v_payment_method
      or v_existing.operation_reference is distinct from
         case when v_payment_method = 'efectivo' then null else v_operation_reference end) then
    raise exception 'La clave de idempotencia ya pertenece a otro pago';
  end if;

  select coalesce(sum(amount), 0)
    into v_total_paid
    from public.spa_payments
   where visit_id = p_visit_id
     and company_id = v_company_id;

  if v_existing.id is null and v_total_paid + p_amount > coalesce(v_price, 0) then
    raise exception 'El pago excede el saldo pendiente';
  end if;

  if v_existing.id is null then
  insert into public.spa_payments (
    company_id,
    visit_id,
    amount,
    payment_method,
    payment_date,
    operation_reference,
    notes,
    source,
    idempotency_key
  )
  values (
    v_company_id,
    p_visit_id,
    p_amount,
    v_payment_method,
    v_payment_date,
    case when v_payment_method = 'efectivo' then null else v_operation_reference end,
    nullif(btrim(p_notes), ''),
    'manual',
    btrim(p_idempotency_key)
  )
  on conflict (company_id, idempotency_key)
    where idempotency_key is not null
  do nothing
  returning id into v_payment_id;

  if v_payment_id is not null then
    v_inserted := true;
  else
    select id
      into v_payment_id
      from public.spa_payments
     where company_id = v_company_id
       and idempotency_key = btrim(p_idempotency_key);
  end if;

  else
    v_payment_id := v_existing.id;
  end if;

  select coalesce(sum(amount), 0)
    into v_total_paid
    from public.spa_payments
   where visit_id = p_visit_id
     and company_id = v_company_id;

  v_payment_status := case
    when v_total_paid >= coalesce(v_price, 0) then 'pagado'
    when v_total_paid > 0 then 'parcial'
    else 'pendiente'
  end;

  return jsonb_build_object(
    'success', true,
    'inserted', v_inserted,
    'visit_id', p_visit_id,
    'payment_status', v_payment_status,
    'total_paid', v_total_paid,
    'payment', (
      select jsonb_build_object(
        'id', payment.id,
        'amount', payment.amount,
        'payment_method', payment.payment_method,
        'payment_date', payment.payment_date,
        'operation_reference', payment.operation_reference,
        'notes', payment.notes
      )
      from public.spa_payments as payment
      where payment.id = v_payment_id
    )
  );
end;
$$;


create or replace function public.rpc_update_marketing_contact(p_contact_id uuid, p_values jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_company_id uuid := public.auth_company_id();
  v_phone text;
  v_segment text := p_values->>'customer_segment';
begin
  if v_company_id is null then raise exception 'Not authorized'; end if;
  v_phone := public.normalize_peru_phone(p_values->>'phone');
  if v_segment is null or v_segment not in ('VIP','Frecuente','Nuevo','En Riesgo','Perdido','Ocasional') then
    raise exception 'Invalid customer segment';
  end if;
  perform 1 from public.crm_marketing_contacts
   where id = p_contact_id and company_id = v_company_id for update;
  if not found then raise exception 'Contacto no encontrado'; end if;
  update public.crm_marketing_contacts set
    phone = v_phone,
    name = nullif(btrim(p_values->>'name'), ''),
    email = nullif(btrim(p_values->>'email'), ''),
    birthday = nullif(p_values->>'birthday', '')::date,
    document_number = nullif(btrim(p_values->>'document_number'), ''),
    opt_in_source = nullif(btrim(p_values->>'opt_in_source'), ''),
    allergies_and_conditions = nullif(btrim(p_values->>'allergies_and_conditions'), ''),
    preferences = nullif(btrim(p_values->>'preferences'), ''),
    internal_notes = nullif(btrim(p_values->>'internal_notes'), ''),
    customer_segment = v_segment, customer_segment_manual = true, updated_at = now()
  where id = p_contact_id and company_id = v_company_id;
  return jsonb_build_object('id', p_contact_id);
end;
$$;
revoke all on function public.rpc_update_marketing_contact(uuid,jsonb) from public, anon;
grant execute on function public.rpc_update_marketing_contact(uuid,jsonb) to authenticated;

create or replace function public.rpc_save_staff(
  p_staff_id uuid, p_name text, p_role text, p_birthday date,
  p_active boolean, p_services uuid[]
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_company_id uuid := public.auth_company_id();
  v_staff_id uuid := p_staff_id;
begin
  if v_company_id is null then raise exception 'Not authorized'; end if;
  if nullif(btrim(p_name),'') is null then raise exception 'Nombre obligatorio'; end if;
  if exists (
    select 1 from unnest(p_services) chosen(id) where not exists (
      select 1 from public.spa_services s where s.id=chosen.id
        and s.company_id=v_company_id and s.is_active
    )
  ) then raise exception 'Servicio inactivo o ajeno a la empresa'; end if;
  if v_staff_id is null then
    insert into public.spa_staff(company_id,name,role,birthday,is_active)
    values(v_company_id,btrim(p_name),p_role,p_birthday,p_active) returning id into v_staff_id;
    insert into public.spa_staff_schedules(company_id,staff_id,day_of_week,start_time,end_time,is_working)
    select v_company_id,v_staff_id,day,'09:00'::time,'18:00'::time,day between 1 and 5
    from generate_series(0,6) day;
  else
    update public.spa_staff set name=btrim(p_name),role=p_role,birthday=p_birthday,
      is_active=p_active,updated_at=now() where id=v_staff_id and company_id=v_company_id;
    if not found then raise exception 'Personal no encontrado'; end if;
  end if;
  delete from public.spa_staff_services where staff_id=v_staff_id and company_id=v_company_id;
  insert into public.spa_staff_services(company_id,staff_id,service_id)
  select v_company_id,v_staff_id,id from (select distinct unnest(p_services) id) chosen;
  return v_staff_id;
end;
$$;

create or replace function public.rpc_save_staff_schedules(p_staff_id uuid, p_schedules jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_company_id uuid := public.auth_company_id();
begin
  if v_company_id is null then raise exception 'Not authorized'; end if;
  perform 1 from public.spa_staff where id=p_staff_id and company_id=v_company_id for update;
  if not found then raise exception 'Personal no encontrado'; end if;
  if jsonb_typeof(p_schedules) is distinct from 'array' or jsonb_array_length(p_schedules) <> 7 then
    raise exception 'Configura los siete días de la semana';
  end if;
  if (select count(distinct day_of_week) from jsonb_to_recordset(p_schedules) as s(day_of_week integer)) <> 7
    or exists(select 1 from jsonb_to_recordset(p_schedules)
       as s(day_of_week integer,start_time time,end_time time,is_working boolean)
       where day_of_week is null or day_of_week not between 0 and 6 or is_working is null
          or start_time is null or end_time is null or (is_working and start_time >= end_time)) then
    raise exception 'El horario debe tener días únicos y una hora de fin posterior al inicio';
  end if;
  delete from public.spa_staff_schedules where staff_id=p_staff_id and company_id=v_company_id;
  insert into public.spa_staff_schedules(company_id,staff_id,day_of_week,start_time,end_time,is_working)
  select v_company_id,p_staff_id,day_of_week,start_time,end_time,is_working
  from jsonb_to_recordset(p_schedules) as s(day_of_week integer,start_time time,end_time time,is_working boolean);
end;
$$;
revoke all on function public.rpc_save_staff(uuid,text,text,date,boolean,uuid[]) from public, anon;
revoke all on function public.rpc_save_staff_schedules(uuid,jsonb) from public, anon;
grant execute on function public.rpc_save_staff(uuid,text,text,date,boolean,uuid[]) to authenticated;
grant execute on function public.rpc_save_staff_schedules(uuid,jsonb) to authenticated;

-- A suspended/expired tenant must also be denied when calling an RPC directly.
-- Privileged server jobs have no end-user auth.uid() and retain their grants.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create or replace function private.guard_active_tenant_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_company uuid;
  v_row_company uuid;
begin
  if v_actor is not null then
    select company_id into v_company from public.profiles where id=v_actor;
    if tg_table_name = 'companies' then
      v_row_company := case when tg_op='DELETE' then old.id else new.id end;
    else
      v_row_company := case when tg_op='DELETE' then old.company_id else new.company_id end;
    end if;
    if v_company is null or v_row_company is distinct from v_company or not exists (
      select 1 from public.companies where id=v_company and status='activa' and subscription_end_at>now()
    ) then raise exception 'La empresa no tiene acceso activo' using errcode='42501'; end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.guard_active_tenant_write() from public, anon, authenticated;
do $$
declare v_table text;
begin
  foreach v_table in array array['companies','crm_marketing_contacts','spa_services','spa_staff',
    'spa_staff_services','spa_staff_schedules','spa_staff_blocks','spa_visits','spa_payments',
    'spa_follow_ups','spa_visit_events','crm_wa_campaigns','crm_wa_queue'] loop
    execute format('drop trigger if exists guard_active_tenant_write on public.%I',v_table);
    execute format('create trigger guard_active_tenant_write before insert or update or delete on public.%I for each row execute function private.guard_active_tenant_write()',v_table);
  end loop;
end;
$$;

-- Function-local maps preserve clone relationships across repeated calls.
create or replace function public.rpc_clone_demo_company(p_template_company_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_new_company_id uuid;
  v_template_company public.companies%rowtype;
  v_template_wa_session public.wa_sessions%rowtype;
  v_date_shift interval := interval '0 days';
  v_service_map jsonb := '{}'::jsonb;
  v_old_service_id uuid;
  v_new_service_id uuid;
  v_staff_map jsonb := '{}'::jsonb;
  v_old_staff_id uuid;
  v_new_staff_id uuid;
  v_contact_map jsonb := '{}'::jsonb;
  v_old_contact_id uuid;
  v_new_contact_id uuid;
  v_visit_map jsonb := '{}'::jsonb;
  v_old_visit_id uuid;
  v_new_visit_id uuid;
  v_campaign_map jsonb := '{}'::jsonb;
  v_old_campaign_id uuid;
  v_new_campaign_id uuid;
begin
  select *
    into v_template_company
    from public.companies
   where id = p_template_company_id
   limit 1;

  if not found then
    raise exception 'Empresa plantilla no encontrada';
  end if;

  select coalesce(
           date_trunc('day', now())
             - date_trunc('day', max(coalesce(completed_at, visit_date))),
           interval '0 days'
         )
    into v_date_shift
    from public.spa_visits
   where company_id = p_template_company_id
     and status = 'completado';

  insert into public.companies (
    name,
    status,
    is_demo,
    settings,
    plan_type,
    subscription_start_at,
    subscription_end_at
  )
  values (
    v_template_company.name || ' (Invitado)',
    'activa',
    true,
    v_template_company.settings,
    'demo',
    now(),
    now() + interval '2 days'
  )
  returning id into v_new_company_id;

  select *
    into v_template_wa_session
    from public.wa_sessions
   where company_id = p_template_company_id
   limit 1;

  if found then
    insert into public.wa_sessions (
      company_id,
      status,
      phone_number,
      bb_project_id,
      bb_host,
      next_allowed_send_at,
      last_connected_at
    )
    values (
      v_new_company_id,
      v_template_wa_session.status,
      v_template_wa_session.phone_number,
      v_template_wa_session.bb_project_id,
      v_template_wa_session.bb_host,
      now(),
      now()
    );
  end if;

  insert into public.spa_products (
    company_id,
    name,
    description,
    price,
    stock,
    is_active,
    image_url,
    created_at,
    updated_at
  )
  select
    v_new_company_id,
    name,
    description,
    price,
    stock,
    is_active,
    image_url,
    created_at,
    updated_at
  from public.spa_products
  where company_id = p_template_company_id;



  for v_old_service_id in
    select id
      from public.spa_services
     where company_id = p_template_company_id
  loop
    insert into public.spa_services (
      company_id,
      name,
      description,
      price,
      min_price,
      promo_price,
      duration_days,
      care_instructions,
      care_image_url,
      is_active,
      created_at,
      updated_at
    )
    select
      v_new_company_id,
      name,
      description,
      price,
      min_price,
      promo_price,
      duration_days,
      care_instructions,
      care_image_url,
      is_active,
      created_at,
      updated_at
    from public.spa_services
    where id = v_old_service_id
    returning id into v_new_service_id;

    v_service_map := v_service_map || jsonb_build_object(v_old_service_id::text, v_new_service_id);
  end loop;



  for v_old_staff_id in
    select id
      from public.spa_staff
     where company_id = p_template_company_id
  loop
    insert into public.spa_staff (
      company_id,
      name,
      birthday,
      role,
      is_active,
      created_at,
      updated_at
    )
    select
      v_new_company_id,
      name,
      birthday,
      role,
      is_active,
      created_at,
      updated_at
    from public.spa_staff
    where id = v_old_staff_id
    returning id into v_new_staff_id;

    v_staff_map := v_staff_map || jsonb_build_object(v_old_staff_id::text, v_new_staff_id);
  end loop;

  insert into public.spa_staff_services (staff_id, service_id, company_id)
  select staff_map.new_id, service_map.new_id, v_new_company_id
    from public.spa_staff_services as old_link
    join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_staff_map)) as staff_map on staff_map.old_id = old_link.staff_id
    join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_service_map)) as service_map on service_map.old_id = old_link.service_id
   where old_link.company_id = p_template_company_id;

  insert into public.spa_staff_schedules (
    company_id,
    staff_id,
    day_of_week,
    start_time,
    end_time,
    is_working,
    created_at,
    updated_at
  )
  select
    v_new_company_id,
    staff_map.new_id,
    schedule.day_of_week,
    schedule.start_time,
    schedule.end_time,
    schedule.is_working,
    schedule.created_at,
    schedule.updated_at
  from public.spa_staff_schedules as schedule
  join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_staff_map)) as staff_map on staff_map.old_id = schedule.staff_id
  where schedule.company_id = p_template_company_id;

  insert into public.spa_staff_blocks (
    company_id,
    staff_id,
    block_date,
    start_time,
    end_time,
    reason,
    created_at,
    updated_at
  )
  select
    v_new_company_id,
    staff_map.new_id,
    schedule.block_date + (extract(day from v_date_shift))::integer,
    schedule.start_time,
    schedule.end_time,
    schedule.reason,
    schedule.created_at + v_date_shift,
    schedule.updated_at + v_date_shift
  from public.spa_staff_blocks as schedule
  join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_staff_map)) as staff_map on staff_map.old_id = schedule.staff_id
  where schedule.company_id = p_template_company_id;



  for v_old_contact_id in
    select id
      from public.crm_marketing_contacts
     where company_id = p_template_company_id
  loop
    insert into public.crm_marketing_contacts (
      company_id,
      phone,
      name,
      tags,
      email,
      document_number,
      birthday,
      opt_in_source,
      notes,
      allergies_and_conditions,
      preferences,
      internal_notes,
      total_spent,
      total_visits,
      last_visit_date,
      customer_segment,
      is_archived,
      created_at,
      updated_at
    )
    select
      v_new_company_id,
      phone,
      name,
      tags,
      email,
      document_number,
      birthday,
      opt_in_source,
      notes,
      allergies_and_conditions,
      preferences,
      internal_notes,
      total_spent,
      total_visits,
      last_visit_date + v_date_shift,
      customer_segment,
      is_archived,
      created_at,
      updated_at
    from public.crm_marketing_contacts
    where id = v_old_contact_id
    returning id into v_new_contact_id;

    v_contact_map := v_contact_map || jsonb_build_object(v_old_contact_id::text, v_new_contact_id);
  end loop;



  for v_old_campaign_id in
    select id
      from public.crm_wa_campaigns
     where company_id = p_template_company_id
  loop
    insert into public.crm_wa_campaigns (
      company_id,
      name,
      message_template,
      status,
      total_contacts,
      sent_count,
      failed_count,
      replied_count,
      created_at,
      started_at,
      completed_at,
      sequence,
      min_delay_sec,
      max_delay_sec
    )
    select
      v_new_company_id,
      name,
      message_template,
      status,
      total_contacts,
      sent_count,
      failed_count,
      replied_count,
      created_at + v_date_shift,
      started_at + v_date_shift,
      completed_at + v_date_shift,
      sequence,
      min_delay_sec,
      max_delay_sec
    from public.crm_wa_campaigns
    where id = v_old_campaign_id
    returning id into v_new_campaign_id;

    v_campaign_map := v_campaign_map || jsonb_build_object(v_old_campaign_id::text, v_new_campaign_id);
  end loop;



  for v_old_visit_id in
    select id
      from public.spa_visits
     where company_id = p_template_company_id
  loop
    insert into public.spa_visits (
      company_id,
      contact_id,
      staff_id,
      service_id,
      status,
      visit_date,
      scheduled_date,
      price_charged,
      payment_status,
      completed_at,
      notes,
      follow_up_date,
      follow_up_sent,
      care_sent,
      debt_due_date,
      duration_minutes,
      created_at
    )
    select
      v_new_company_id,
      contact_map.new_id,
      staff_map.new_id,
      service_map.new_id,
      visit.status,
      visit.visit_date + v_date_shift,
      visit.scheduled_date + v_date_shift,
      visit.price_charged,
      visit.payment_status,
      visit.completed_at + v_date_shift,
      visit.notes,
      visit.follow_up_date + v_date_shift,
      visit.follow_up_sent,
      visit.care_sent,
      visit.debt_due_date + v_date_shift,
      visit.duration_minutes,
      visit.created_at + v_date_shift
    from public.spa_visits as visit
    join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_contact_map)) as contact_map on contact_map.old_id = visit.contact_id
    join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_service_map)) as service_map on service_map.old_id = visit.service_id
    left join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_staff_map)) as staff_map on staff_map.old_id = visit.staff_id
    where visit.id = v_old_visit_id
    returning id into v_new_visit_id;

    v_visit_map := v_visit_map || jsonb_build_object(v_old_visit_id::text, v_new_visit_id);
  end loop;

  insert into public.spa_payments (
    company_id,
    visit_id,
    amount,
    payment_method,
    payment_date,
    notes,
    created_at,
    source,
    idempotency_key
  )
  select
    v_new_company_id,
    visit_map.new_id,
    payment.amount,
    payment.payment_method,
    payment.payment_date + v_date_shift,
    payment.notes,
    payment.created_at + v_date_shift,
    payment.source,
    'demo-clone:' || v_new_company_id::text || ':payment:' || payment.id::text
  from public.spa_payments as payment
  join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_visit_map)) as visit_map on visit_map.old_id = payment.visit_id
  where payment.company_id = p_template_company_id;

  insert into public.crm_wa_queue (
    company_id,
    campaign_id,
    contact_id,
    visit_id,
    phone,
    message,
    status,
    error_message,
    sent_at,
    created_at,
    scheduled_for,
    replied,
    delay_after_ms,
    media_url,
    attempt_count,
    max_attempts,
    next_attempt_at,
    idempotency_key,
    provider_message_id,
    last_error_code,
    last_error_at,
    priority,
    message_type
  )
  select
    v_new_company_id,
    campaign_map.new_id,
    contact_map.new_id,
    visit_map.new_id,
    queue.phone,
    queue.message,
    'sent',
    queue.error_message,
    queue.sent_at + v_date_shift,
    queue.created_at + v_date_shift,
    queue.scheduled_for + v_date_shift,
    queue.replied,
    queue.delay_after_ms,
    queue.media_url,
    queue.attempt_count,
    queue.max_attempts,
    coalesce(queue.next_attempt_at + v_date_shift, now()),
    'demo-clone:' || v_new_company_id::text || ':message:' || queue.id::text,
    'demo-clone-' || queue.id::text,
    queue.last_error_code,
    queue.last_error_at + v_date_shift,
    queue.priority,
    queue.message_type
  from public.crm_wa_queue as queue
  left join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_campaign_map)) as campaign_map on campaign_map.old_id = queue.campaign_id
  left join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_contact_map)) as contact_map on contact_map.old_id = queue.contact_id
  left join (select key::uuid old_id, value::uuid new_id from jsonb_each_text(v_visit_map)) as visit_map on visit_map.old_id = queue.visit_id
  where queue.company_id = p_template_company_id
    and queue.idempotency_key like 'demo-fixture:message:%'
    and queue.status = 'sent';

  return jsonb_build_object(
    'success', true,
    'new_company_id', v_new_company_id,
    'date_shift_days', extract(day from v_date_shift)
  );
end;
$function$;

revoke all on function public.rpc_clone_demo_company(uuid)
  from public, anon, authenticated;
grant execute on function public.rpc_clone_demo_company(uuid)
  to service_role;

create or replace function public.rpc_manage_queue_message(
  p_message_id uuid, p_message text default null, p_scheduled_for timestamptz default null,
  p_cancel boolean default false
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_company_id uuid := public.auth_company_id();
  v_status text;
begin
  if v_company_id is null then raise exception 'Not authorized'; end if;
  select status into v_status from public.crm_wa_queue
   where id=p_message_id and company_id=v_company_id for update;
  if not found then raise exception 'Mensaje no encontrado'; end if;
  if v_status not in ('queued','retry_scheduled') then
    raise exception 'El mensaje ya está en proceso o fue enviado; actualiza la lista';
  end if;
  if p_cancel then
    update public.crm_wa_queue set status='cancelled',last_error_code='USER_CANCELLED',last_error_at=now()
      where id=p_message_id and company_id=v_company_id;
  else
    if nullif(btrim(p_message),'') is null or char_length(p_message)>5000 then
      raise exception 'El mensaje debe tener entre 1 y 5000 caracteres';
    end if;
    if p_scheduled_for is null or p_scheduled_for<now()-interval '5 minutes' then
      raise exception 'Selecciona una fecha actual o futura para el mensaje';
    end if;
    update public.crm_wa_queue set message=btrim(p_message),scheduled_for=p_scheduled_for,next_attempt_at=p_scheduled_for
      where id=p_message_id and company_id=v_company_id;
  end if;
end;
$$;
revoke update on public.crm_wa_queue from authenticated;
revoke all on function public.rpc_manage_queue_message(uuid,text,timestamptz,boolean) from public, anon;
grant execute on function public.rpc_manage_queue_message(uuid,text,timestamptz,boolean) to authenticated;

create or replace function public.rpc_register_visit(
  p_contact_id uuid, p_service_id uuid, p_staff_id uuid, p_visit_date timestamptz,
  p_price_charged numeric default null, p_notes text default null,
  p_duration_minutes integer default 60, p_status text default 'agendado',
  p_new_contact jsonb default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_company_id uuid := public.auth_company_id();
  v_contact_id uuid := p_contact_id;
  v_phone text;
  v_visit jsonb;
  v_visit_id uuid;
begin
  if v_company_id is null then raise exception 'Not authorized'; end if;
  if p_status not in ('agendado','en_curso','completado','cancelado','no_asistio') then
    raise exception 'Estado de atención inválido';
  end if;
  if p_status='agendado' and p_visit_date<now()-interval '5 minutes' then
    raise exception 'Selecciona una fecha futura o registra la atención en el historial';
  end if;
  if p_new_contact is not null then
    if nullif(btrim(p_new_contact->>'name'),'') is null then raise exception 'Nombre obligatorio'; end if;
    v_phone := public.normalize_peru_phone(p_new_contact->>'phone');
    if exists(select 1 from public.crm_marketing_contacts where company_id=v_company_id and phone_normalized=v_phone) then
      raise exception 'El celular ya está registrado. Selecciona el cliente existente';
    end if;
    v_contact_id := (public.rpc_upsert_marketing_contact(
      p_phone=>v_phone,p_name=>p_new_contact->>'name',p_tags=>array['cliente'],
      p_document_number=>p_new_contact->>'document_number'
    )->>'id')::uuid;
  end if;
  v_visit := public.rpc_create_visit(v_contact_id,p_service_id,p_staff_id,p_visit_date,p_price_charged,p_notes,p_duration_minutes);
  v_visit_id := (v_visit->>'visit_id')::uuid;
  if p_status='en_curso' then
    perform public.rpc_update_visit(p_visit_id=>v_visit_id,p_staff_id=>p_staff_id,p_status=>'en_curso');
  elsif p_status='completado' then
    perform public.rpc_complete_visit(v_visit_id);
  elsif p_status in ('cancelado','no_asistio') then
    perform public.rpc_set_visit_outcome(v_visit_id,p_status);
  end if;
  return v_visit || jsonb_build_object('contact_id',v_contact_id,'status',p_status);
end;
$$;
revoke all on function public.rpc_register_visit(uuid,uuid,uuid,timestamptz,numeric,text,integer,text,jsonb) from public,anon;
grant execute on function public.rpc_register_visit(uuid,uuid,uuid,timestamptz,numeric,text,integer,text,jsonb) to authenticated;
revoke insert on public.spa_visits from authenticated;
drop index if exists public.idx_spa_staff_company;

-- Match the explicit opt-in defaults shown in message settings.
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
         debt_due_date = v_debt_due_date,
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

commit;
