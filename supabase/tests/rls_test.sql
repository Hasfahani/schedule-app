-- Run the entire script as postgres in SQL Editor after 001 and 002.
-- No existing accounts or customer records are required. Fixtures roll back.
begin;
do $$
declare
  businesses text[] := array['fixwerk','plumber'];
  users uuid[] := array[gen_random_uuid(), gen_random_uuid()];
  clients uuid[] := array[gen_random_uuid(), gen_random_uuid()];
  job_ids uuid[] := array[gen_random_uuid(), gen_random_uuid()];
  photos uuid[] := array[gen_random_uuid(), gen_random_uuid()];
  paths text[];
  tenant text;
  other integer;
  relation text;
  test_id uuid;
  job public.jobs;
  fixture_phone text := '+' || (10000000000000 + floor(random()*90000000000000))::bigint;
begin
  if not exists (select from storage.buckets where id = 'job-photos' and public = false)
     or not (select relrowsecurity from pg_class where oid = 'storage.objects'::regclass) then
    raise exception 'Expected private bucket and Storage RLS';
  end if;
  for i in 1..2 loop
    tenant := businesses[i];
    paths[i] := tenant || '/' || job_ids[i] || '/' || photos[i] || '.jpg';
    insert into auth.users (id) values (users[i]);
    insert into public.profiles (user_id,business_id) values (users[i],tenant);
    insert into public.customers (id,business_id,name,phone) values (clients[i],tenant,'Test',fixture_phone);
    insert into public.jobs (id,business_id,customer_id,source) values (job_ids[i],tenant,clients[i],'Test');
  end loop;

  for i in 1..2 loop
    tenant := businesses[i];
    perform set_config('request.jwt.claim.sub',users[i]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[i],'role','authenticated')::text,true);
    set local role authenticated;
    if public.current_business_id() is distinct from tenant
       or not exists (select from public.profiles where user_id = users[i])
       or not exists (select from public.customers where id = clients[i])
       or not exists (select from public.jobs where id = job_ids[i])
    then raise exception '% cannot read own records', tenant; end if;
    insert into storage.objects (bucket_id,name) values ('job-photos',paths[i]);
    insert into public.job_photos (business_id,job_id,id,path) values (tenant,job_ids[i],photos[i],paths[i]);
    reset role;
  end loop;

  for i in 1..2 loop
    tenant := businesses[i];
    other := 3-i;
    perform set_config('request.jwt.claim.sub',users[i]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[i],'role','authenticated')::text,true);
    set local role authenticated;
    if not exists (select from storage.objects where bucket_id='job-photos' and name=paths[i])
       or not exists (select from public.job_photos where id=photos[i])
       or exists (select from public.profiles where user_id=users[other])
       or exists (select from public.customers where id=clients[other])
       or exists (select from public.jobs where id=job_ids[other])
       or exists (select from public.job_photos where id=photos[other])
       or exists (select from storage.objects where bucket_id='job-photos' and name=paths[other])
    then raise exception '% incorrect read permissions', tenant; end if;

    update public.customers set name='Forbidden' where id=clients[other];
    if found then raise exception '% modified foreign customer',tenant; end if;
    update public.jobs set status='erledigt' where id=job_ids[other];
    if found then raise exception '% modified foreign job',tenant; end if;
    begin
      update public.profiles set business_id=businesses[other] where user_id=users[i];
      if found then raise exception 'Profile reassignment'; end if;
    exception when insufficient_privilege then null; end;
    begin
      insert into public.customers (business_id,name,phone) values (businesses[other],'Test',fixture_phone||'1');
      raise exception 'Foreign customer insert';
    exception when insufficient_privilege then null; end;
    begin
      insert into public.jobs (business_id,customer_id,source) values (businesses[other],clients[other],'Test');
      raise exception 'Foreign job insert';
    exception when insufficient_privilege then null; end;
    begin
      update public.jobs set business_id=businesses[other],customer_id=clients[other] where id=job_ids[i];
      raise exception 'Tenant reassignment';
    exception when insufficient_privilege then null; end;
    begin
      update public.jobs set customer_id=clients[other] where id=job_ids[i];
      raise exception 'Cross-business customer link';
    exception when foreign_key_violation then null; end;
    begin
      perform public.save_job(jsonb_build_object('id',job_ids[other],'status','erledigt'));
      raise exception 'Foreign RPC edit';
    exception when no_data_found or insufficient_privilege then null; end;
    test_id := gen_random_uuid();
    begin
      insert into public.job_photos (id,business_id,job_id,path)
      values (test_id,businesses[other],job_ids[other],businesses[other]||'/'||job_ids[other]||'/'||test_id||'.jpg');
      raise exception 'Foreign photo insert';
    exception when insufficient_privilege then null; end;
    begin
      insert into public.job_photos (id,business_id,job_id,path)
      values (test_id,tenant,job_ids[other],tenant||'/'||job_ids[other]||'/'||test_id||'.jpg');
      raise exception 'Cross-business job link';
    exception when foreign_key_violation then null; end;
    foreach relation in array businesses loop
      begin
        insert into storage.objects (bucket_id,name)
        values ('job-photos',relation||'/'||job_ids[other]||'/'||test_id||'.jpg');
        raise exception 'Foreign Storage insert';
      exception when insufficient_privilege then null; end;
    end loop;

    begin
      perform public.save_job('{"status":"geplant"}',jsonb_build_object('name','Invalid','phone',fixture_phone||'2'));
      raise exception 'Invalid appointment accepted';
    exception when check_violation then null; end;
    if exists (select from public.customers c where c.phone=fixture_phone||'2') then
      raise exception 'Partial customer committed';
    end if;
    job := public.save_job(jsonb_build_object('business_id',businesses[other]),
      jsonb_build_object('business_id',businesses[other],'name','Valid','phone',fixture_phone||'2'));
    if job.business_id is distinct from tenant or not exists (
      select from public.customers c where c.id=job.customer_id and c.business_id=tenant
    ) then raise exception 'RPC did not use the authenticated business'; end if;

    job := public.save_job(jsonb_build_object('id',job_ids[i],'appointment_date','2040-04-04',
      'status','geplant','slot_start','10:00','slot_end','12:00'));
    update public.jobs set reminder_sent_at=now() where id=job_ids[i];
    update public.jobs set work_notes='Test' where id=job_ids[i] returning * into strict job;
    if job.reminder_sent_at is null then raise exception 'Lost reminder on notes edit'; end if;
    update public.jobs set slot_end='11:00' where id=job_ids[i] returning * into strict job;
    if job.reminder_sent_at is not null then raise exception 'Reminder survived reschedule'; end if;
    reset role;
  end loop;

  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('request.jwt.claims','{"role":"anon"}',true);
  set local role anon;
  foreach relation in array array['public.profiles','public.customers','public.jobs','public.job_photos'] loop
    if has_table_privilege('anon',relation,'SELECT,INSERT,UPDATE,DELETE') then
      raise exception 'Anonymous privileges on %', relation;
    end if;
  end loop;
  begin
    perform 1 from storage.objects where bucket_id='job-photos';
    if found then raise exception 'Anonymous Storage read'; end if;
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects (bucket_id,name)
    values ('job-photos','fixwerk/'||job_ids[1]||'/'||gen_random_uuid()||'.jpg');
    raise exception 'Anonymous Storage insert';
  exception when insufficient_privilege then null; end;
  reset role;
end;
$$;
rollback;
