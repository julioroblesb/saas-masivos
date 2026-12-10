-- Real PostgreSQL regression tests. Every write is rolled back.
begin;
select no_plan();

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;
create temporary table journey (name text primary key, id uuid);
insert into journey select 'first', (public.rpc_create_visit(
  '00000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000020',
  '00000000-0000-4000-8000-000000000030', now() + interval '1 day', 100
)->>'visit_id')::uuid;
select is((select status from public.spa_visits where id = (select id from journey where name='first')), 'agendado', 'booking starts scheduled');
select throws_ok($$select public.rpc_create_visit(
  '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000020',
  '00000000-0000-4000-8000-000000000030', now() + interval '1 day 30 minutes', 100
)$$, 'P0001', null, 'overlapping booking is rejected');
select throws_ok($$select public.rpc_create_visit(
  '00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000020', null, now(), 100
)$$, 'P0001', null, 'foreign contact cannot be booked');
select throws_ok($$select public.rpc_create_visit(
  '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000021', null, now(), 100
)$$, 'P0001', null, 'foreign service cannot be booked');
select lives_ok($$select public.rpc_reschedule_visit((select id from journey where name='first'), now() + interval '2 days')$$, 'booking can be rescheduled');
select ok((select visit_date=scheduled_date from public.spa_visits where id=(select id from journey where name='first')), 'both booking dates stay synchronized');
select lives_ok($$select public.rpc_update_visit(p_visit_id => (select id from journey where name='first'), p_price_charged => 120, p_status => 'en_curso')$$, 'booking starts and price can be changed');
select throws_ok($$select public.rpc_complete_visit_with_payment(
  p_visit_id => (select id from journey where name='first'), p_initial_payment => 121,
  p_payment_method => 'efectivo', p_idempotency_key => 'journey-overflow'
)$$, 'P0001', null, 'completion rejects overpayment');
select is((select status from public.spa_visits where id=(select id from journey where name='first')), 'en_curso', 'failed completion rolls back status');
select is((select count(*) from public.spa_payments where visit_id=(select id from journey where name='first')), 0::bigint, 'failed completion leaves no payment');
select lives_ok($$select public.rpc_complete_visit_with_payment(
  p_visit_id => (select id from journey where name='first'), p_initial_payment => 40,
  p_payment_method => 'yape', p_operation_reference => 'LOCAL-123',
  p_idempotency_key => 'journey-partial', p_is_credit => true,
  p_debt_due_date => current_date + 7
)$$, 'completion with partial electronic payment succeeds');
select is((select payment_status from public.spa_visits where id=(select id from journey where name='first')), 'parcial', 'partial payment is reflected on visit');
select is((select count(*) from public.crm_wa_queue where visit_id=(select id from journey where name='first')),0::bigint,'automatic messages stay disabled unless explicitly enabled');
select is((select sum(amount) from public.spa_payments where visit_id=(select id from journey where name='first')), 40::numeric, 'payment ledger matches partial amount');
reset role;
select is((select count(*) from public.spa_visit_events where visit_id=(select id from journey where name='first') and event_type='completed'), 1::bigint, 'one completion event exists');
set local role authenticated;
select throws_ok($$select public.rpc_set_visit_outcome((select id from journey where name='first'), 'cancelado')$$, 'P0001', null, 'completed visit cannot be cancelled');
select throws_ok($$select public.rpc_add_visit_payment((select id from journey where name='first'), 10, 'yape', 'journey-no-ref')$$, 'P0001', null, 'electronic payments require operation reference');
select throws_ok($$select public.rpc_add_visit_payment((select id from journey where name='first'), 10, 'efectivo', 'journey-future', now() + interval '1 day')$$, 'P0001', null, 'future payments are rejected');
select lives_ok($$select public.rpc_add_visit_payment((select id from journey where name='first'), 80, 'efectivo', 'journey-settle')$$, 'debt can be settled');
select is((select payment_status from public.spa_visits where id=(select id from journey where name='first')), 'pagado', 'settlement synchronizes paid status');
select ok((select debt_due_date is null from public.spa_visits where id=(select id from journey where name='first')), 'settlement clears debt due date');
select lives_ok($$select public.rpc_add_visit_payment((select id from journey where name='first'), 80, 'efectivo', 'journey-settle')$$, 'retry after full settlement is idempotent');
select is((select count(*) from public.spa_payments where visit_id=(select id from journey where name='first')), 2::bigint, 'retry creates no duplicate payment');
select throws_ok($$select public.rpc_add_visit_payment((select id from journey where name='first'), 1, 'efectivo', 'journey-extra')$$, 'P0001', null, 'new payment after settlement is rejected');

insert into journey select 'cancel', (public.rpc_create_visit(
  '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000020', null, now() + interval '3 days', 100
)->>'visit_id')::uuid;
select lives_ok($$select public.rpc_set_visit_outcome((select id from journey where name='cancel'), 'cancelado')$$, 'booking can be cancelled');
select lives_ok($$select public.rpc_set_visit_outcome((select id from journey where name='cancel'), 'cancelado')$$, 'cancellation can be retried');
reset role;
select is((select count(*) from public.spa_visit_events where visit_id=(select id from journey where name='cancel') and event_type='cancelled'), 1::bigint, 'cancellation event is unique');
set local role authenticated;
select throws_ok($$select public.rpc_complete_visit((select id from journey where name='cancel'))$$, 'P0001', null, 'cancelled visit cannot be completed');
select throws_ok($$select public.rpc_add_visit_payment((select id from journey where name='cancel'), 10, 'efectivo', 'journey-cancelled-payment')$$, 'P0001', null, 'cancelled visit cannot receive payments');
select throws_ok($$select public.rpc_add_visit_payment((select id from journey where name='cancel'), 80, 'efectivo', 'journey-settle')$$, 'P0001', null, 'idempotency key cannot be reused for another visit');

reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
set local role authenticated;
select throws_ok($$select public.rpc_add_visit_payment((select id from journey where name='first'), 1, 'efectivo', 'journey-foreign')$$, 'P0001', null, 'tenant B cannot pay tenant A visit');
select throws_ok($$select public.rpc_reschedule_visit((select id from journey where name='cancel'), now()+interval '5 days')$$, 'P0001', null, 'tenant B cannot reschedule tenant A visit');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;
select lives_ok($$select public.rpc_update_marketing_contact('00000000-0000-4000-8000-000000000010',
  '{"phone":"977001100","name":"Client edited","email":"","customer_segment":"VIP"}')$$,
  'phone can change without replacing contact identity');
select is((select phone from public.crm_marketing_contacts where id='00000000-0000-4000-8000-000000000010'), '51977001100', 'phone is normalized on edit');
select is((select contact_id from public.spa_visits where id=(select id from journey where name='first')), '00000000-0000-4000-8000-000000000010'::uuid, 'visit remains linked to edited contact');
select ok((select email is null from public.crm_marketing_contacts where id='00000000-0000-4000-8000-000000000010'), 'optional profile values can be cleared');
select throws_ok($$select public.rpc_update_marketing_contact('00000000-0000-4000-8000-000000000011',
  '{"phone":"977001101","customer_segment":"VIP"}')$$, 'P0001', null, 'foreign contact cannot be edited');
insert into journey values ('staff', public.rpc_save_staff(null, 'Journey Staff', 'Especialista', null, true,
  array['00000000-0000-4000-8000-000000000020'::uuid]));
select is((select count(*) from public.spa_staff_schedules where staff_id=(select id from journey where name='staff')), 7::bigint, 'staff and seven default schedules are created together');
select throws_ok($$select public.rpc_save_staff((select id from journey where name='staff'), 'Should not persist', null, null, true,
  array['00000000-0000-4000-8000-000000000021'::uuid])$$, 'P0001', null, 'foreign service assignment is rejected');
select is((select name from public.spa_staff where id=(select id from journey where name='staff')), 'Journey Staff', 'invalid staff edit leaves original name');
select is((select count(*) from public.spa_staff_services where staff_id=(select id from journey where name='staff')), 1::bigint, 'invalid staff edit retains original services');
select throws_ok($$select public.rpc_save_staff_schedules((select id from journey where name='staff'),
  (select jsonb_agg(jsonb_build_object('day_of_week', d, 'start_time','18:00','end_time','09:00','is_working',true)) from generate_series(0,6) d))$$,
  'P0001', null, 'invalid schedule is rejected');
select is((select count(*) from public.spa_staff_schedules where staff_id=(select id from journey where name='staff') and start_time='09:00'), 7::bigint, 'failed schedule save preserves every original day');
select lives_ok($$select public.rpc_save_staff_schedules((select id from journey where name='staff'),
  (select jsonb_agg(jsonb_build_object('day_of_week', d, 'start_time','10:00','end_time','17:00','is_working',true)) from generate_series(0,6) d))$$,
  'valid weekly schedule saves');
select is((select count(*) from public.spa_staff_schedules where staff_id=(select id from journey where name='staff') and start_time='10:00'), 7::bigint, 'all seven schedule changes persist');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;
select throws_ok($$select public.rpc_register_visit(null,'00000000-0000-4000-8000-000000000021',null,now()+interval '1 day',
  p_new_contact=>'{"name":"Atomic client","phone":"977006600"}')$$,'P0001',null,'failed booking rejects foreign service');
select is((select count(*) from public.crm_marketing_contacts where phone_normalized='51977006600'),0::bigint,'failed booking rolls back new contact too');
insert into journey select 'inline', (public.rpc_register_visit(null,'00000000-0000-4000-8000-000000000020',null,now()+interval '1 day',
  p_new_contact=>'{"name":"Atomic client","phone":"977006600"}')->>'visit_id')::uuid;
select is((select c.phone_normalized from public.spa_visits v join public.crm_marketing_contacts c on c.id=v.contact_id where v.id=(select id from journey where name='inline')),'51977006600','inline booking persists matching contact and visit');
select throws_ok($$select public.rpc_register_visit(null,'00000000-0000-4000-8000-000000000020',null,now()+interval '2 days',
  p_new_contact=>'{"name":"Do not overwrite","phone":"977006600"}')$$,'P0001',null,'inline booking does not overwrite an existing contact');
select is((select name from public.crm_marketing_contacts where phone_normalized='51977006600'),'Atomic client','duplicate inline phone preserves original profile');
reset role;
update public.companies set settings=jsonb_set(settings,'{auto_messages}','{"careEnabled":true,"followUpEnabled":true}')
where id='00000000-0000-4000-8000-000000000001';
set local role authenticated;
insert into journey select 'messages',(public.rpc_register_visit('00000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000020',null,now(),p_status=>'completado')->>'visit_id')::uuid;
select is((select count(*) from public.crm_wa_queue where visit_id=(select id from journey where name='messages')),2::bigint,'enabled care and follow-up create exactly two messages');
select lives_ok($$select public.rpc_complete_visit((select id from journey where name='messages'))$$,'completion can be retried with automatic messages enabled');
select is((select count(*) from public.crm_wa_queue where visit_id=(select id from journey where name='messages')),2::bigint,'completion retry does not duplicate automatic messages');
insert into journey select 'no-show',(public.rpc_create_visit('00000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000020',null,now()+interval '4 days')->>'visit_id')::uuid;
select lives_ok($$select public.rpc_set_visit_outcome((select id from journey where name='no-show'),'no_asistio')$$,'appointment can be marked as no-show');
select is((select status from public.spa_visits where id=(select id from journey where name='no-show')),'no_asistio','no-show state persists');
select throws_ok($$select public.rpc_complete_visit((select id from journey where name='no-show'))$$,'P0001',null,'no-show cannot be silently completed');
reset role;
select * from finish();
rollback;
