-- Run in a test database after both migrations. All test rows roll back.
begin;
do $$
declare
  biz text := 'test-' || gen_random_uuid()::text;
  person jsonb := '{"name":"Test","phone":"+491761234567","email":"a@example.invalid",
    "street":"Musterweg 1","zip":"10115","city":"Berlin","area":"Mitte","language":"en"}';
  job jsonb := '{"source":"Google Ads","service":"Backofen","brand":"AEG","model":"","problem":"Heizt nicht","fee":9.99}';
  raw jsonb := '{"gclid":"test","page_url":"https://example.invalid/ofen","custom":[1,2]}';
  cid uuid;
  result jsonb;
begin
  if has_function_privilege('anon', 'public.receive_enquiry(text,jsonb,jsonb,jsonb)', 'execute')
      or has_function_privilege('authenticated', 'public.receive_enquiry(text,jsonb,jsonb,jsonb)', 'execute') then
    raise exception 'Intake must be service-only';
  end if;

  result := public.receive_enquiry(biz, person, job, raw);
  select id into strict cid from public.customers where business_id = biz and phone = person->>'phone';
  if result <> '{"ok":true}' or not exists (
    select 1 from public.jobs where business_id = biz and customer_id = cid
      and status = 'neu' and source = 'Google Ads' and raw_enquiry = raw
      and gclid = 'test' and page_url = raw->>'page_url'
  ) then raise exception 'Customer or job missing'; end if;

  update public.jobs set created_at = now() - interval '9 minutes 59 seconds', status = 'erledigt' where business_id = biz;
  result := public.receive_enquiry(biz, person || '{"name":"Changed"}', job, raw);
  if result <> '{"ok":true,"duplicate":true}' or (select count(*) from public.jobs where business_id = biz) <> 1
      or (select name from public.customers where id = cid) <> 'Test' then
    raise exception 'Duplicate wrote data';
  end if;

  result := public.receive_enquiry(biz || '-other', person, job, raw);
  if result <> '{"ok":true}' or not exists (
    select 1 from public.jobs where business_id = biz || '-other' and customer_id <> cid
  ) then raise exception 'Different businesses must not share customers or duplicate checks'; end if;

  update public.jobs set created_at = now() - interval '10 minutes' where business_id = biz;
  result := public.receive_enquiry(biz, person || '{"email":"","name":"Updated","language":null}', job, raw);
  if result <> '{"ok":true}' or (select count(*) from public.jobs where customer_id = cid) <> 2
      or not exists (select 1 from public.customers where id = cid and name = 'Updated'
        and email = 'a@example.invalid' and language = 'en') then
    raise exception 'Expected a second job attached to the original customer';
  end if;
end;
$$;
rollback;
