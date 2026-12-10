begin;
select no_plan();
create temporary table admin_journey(name text primary key, id uuid);
grant select, insert on admin_journey to authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
insert into admin_journey select 'campaign',(public.rpc_create_campaign('Local transactional campaign',
  array['00000000-0000-4000-8000-000000000010'::uuid],array[]::text[],
  '[{"type":"text","content":"Primero"},{"type":"text","content":"Segundo"}]',45,90)->>'campaign_id')::uuid;
select is((select count(*) from public.crm_wa_queue where campaign_id=(select id from admin_journey where name='campaign')),2::bigint,'two campaign steps produce two queue rows');
select ok((select bool_and(contact_id='00000000-0000-4000-8000-000000000010'::uuid and company_id='00000000-0000-4000-8000-000000000001'::uuid) from public.crm_wa_queue where campaign_id=(select id from admin_journey where name='campaign')),'campaign queue retains tenant and contact relationships');
insert into admin_journey select 'message',id from public.crm_wa_queue where campaign_id=(select id from admin_journey where name='campaign') limit 1;
select lives_ok($$select public.rpc_manage_queue_message((select id from admin_journey where name='message'),'Mensaje editado',now()+interval '1 day')$$,'pending message can be edited');
select is((select message from public.crm_wa_queue where id=(select id from admin_journey where name='message')),'Mensaje editado','message edit persists');
select throws_ok($$update public.crm_wa_queue set status='sent' where id=(select id from admin_journey where name='message')$$,'42501',null,'browser cannot forge provider delivery state');
select lives_ok($$select public.rpc_manage_queue_message((select id from admin_journey where name='message'),p_cancel=>true)$$,'pending message can be cancelled');
select throws_ok($$select public.rpc_manage_queue_message((select id from admin_journey where name='message'),'Too late',now())$$,'P0001',null,'terminal messages cannot be edited');
select throws_ok($$select public.rpc_create_campaign('Invalid',array['00000000-0000-4000-8000-000000000010'::uuid],array[]::text[],'[]',45,90)$$,'P0001',null,'empty campaign sequence is rejected');
select throws_ok($$select public.rpc_create_campaign('Foreign',array['00000000-0000-4000-8000-000000000011'::uuid],array[]::text[],'[{"content":"Test"}]',45,90)$$,'P0001',null,'foreign recipients cannot create a campaign');
select lives_ok($$select public.rpc_cancel_campaign((select id from admin_journey where name='campaign'))$$,'campaign can be cancelled');
select is((select count(*) from public.crm_wa_queue where campaign_id=(select id from admin_journey where name='campaign') and status='cancelled'),2::bigint,'campaign cancellation cancels all pending steps');
reset role;

update public.companies set status='suspendida' where id='00000000-0000-4000-8000-000000000001';
set local role authenticated;
select throws_ok($$select public.rpc_upsert_marketing_contact('977009900','Blocked',array[]::text[])$$,'42501',null,'suspended tenant cannot write through contact RPC');
select throws_ok($$insert into public.spa_services(company_id,name,price) values('00000000-0000-4000-8000-000000000001','Blocked',10)$$,'42501',null,'suspended tenant cannot bypass the UI with direct API writes');
select throws_ok($$select public.rpc_update_company_settings('Blocked',null)$$,'42501',null,'suspended tenant cannot write settings through RPC');
reset role;
select set_config('request.jwt.claim.sub','',true);
update public.companies set status='activa' where id='00000000-0000-4000-8000-000000000001';

insert into admin_journey select 'clone1',(public.rpc_clone_demo_company('00000000-0000-4000-8000-000000000001')->>'new_company_id')::uuid;
insert into admin_journey select 'clone2',(public.rpc_clone_demo_company('00000000-0000-4000-8000-000000000001')->>'new_company_id')::uuid;
select isnt((select id from admin_journey where name='clone1'),(select id from admin_journey where name='clone2'),'repeated clone calls produce independent tenants');
select ok((select is_demo from public.companies where id=(select id from admin_journey where name='clone1')),'clone is a demo');
select is((select count(*) from public.spa_services where company_id=(select id from admin_journey where name='clone1')),(select count(*) from public.spa_services where company_id='00000000-0000-4000-8000-000000000001'),'demo clones every service');
select is((select count(*) from public.spa_staff_services where company_id=(select id from admin_journey where name='clone1')),(select count(*) from public.spa_staff_services where company_id='00000000-0000-4000-8000-000000000001'),'demo clones staff service assignments');
select is((select count(*) from public.spa_visits v join public.crm_marketing_contacts c on c.id=v.contact_id where v.company_id=(select id from admin_journey where name='clone1') and c.company_id<>v.company_id),0::bigint,'cloned visits point only to cloned contacts');
select is((select count(*) from public.spa_visits v join public.spa_services s on s.id=v.service_id where v.company_id=(select id from admin_journey where name='clone1') and s.company_id<>v.company_id),0::bigint,'cloned visits point only to cloned services');
select throws_ok($$select public.rpc_purge_demo_tenants(array['00000000-0000-4000-8000-000000000001'::uuid],'10000000-0000-4000-8000-000000000004')$$,'P0001',null,'demo purge rejects real businesses');
select lives_ok($$select public.rpc_purge_demo_tenants(array[(select id from admin_journey where name='clone1')],'10000000-0000-4000-8000-000000000004')$$,'demo can be purged transactionally');
select is((select count(*) from public.companies where id=(select id from admin_journey where name='clone1')),0::bigint,'purged demo is gone');
select ok(exists(select 1 from public.companies where id=(select id from admin_journey where name='clone2')),'purge preserves unrelated demo');
select * from finish();
rollback;
