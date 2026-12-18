-- Apply after 001_schema.sql. Only the website's server can submit enquiries.
begin;

grant select, insert, update on public.customers to service_role;
grant select, insert on public.jobs to service_role;

-- Preserve the submission identity if a technician later edits the customer's phone.
alter table public.jobs add column if not exists enquiry_phone text;
create index if not exists jobs_recent_enquiries
  on public.jobs (business_id, enquiry_phone, created_at desc) where enquiry_phone is not null;

create or replace function public.receive_enquiry(
  p_business text, p_customer jsonb, p_job jsonb, p_raw jsonb
) returns jsonb
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  phone_key text := p_customer->>'phone';
  customer_key uuid;
begin
  -- With READ COMMITTED, a waiting retry sees the preceding transaction's insert.
  perform pg_advisory_xact_lock(hashtextextended(p_business || ':' || phone_key, 0));
  if exists (
    select 1 from public.jobs
    where business_id = p_business and enquiry_phone = phone_key
      and created_at > now() - interval '10 minutes'
  ) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;

  insert into public.customers as c (business_id, name, phone, email, street, zip, city, area, language)
  values (
    p_business, coalesce(nullif(p_customer->>'name', ''), phone_key), phone_key,
    p_customer->>'email', p_customer->>'street', p_customer->>'zip',
    p_customer->>'city', p_customer->>'area', coalesce(p_customer->>'language', 'de')
  )
  on conflict (business_id, phone) do update set
    name = coalesce(nullif(p_customer->>'name', ''), c.name),
    email = coalesce(nullif(excluded.email, ''), c.email),
    street = coalesce(nullif(excluded.street, ''), c.street),
    zip = coalesce(nullif(excluded.zip, ''), c.zip),
    city = coalesce(nullif(excluded.city, ''), c.city),
    area = coalesce(nullif(excluded.area, ''), c.area),
    language = coalesce(p_customer->>'language', c.language)
  returning id into customer_key;

  insert into public.jobs (
    business_id, customer_id, enquiry_phone, status, source, service, brand, model, problem, fee, raw_enquiry
  ) values (
    p_business, customer_key, phone_key, 'neu', p_job->>'source',
    p_job->>'service', p_job->>'brand', p_job->>'model', p_job->>'problem',
    (p_job->>'fee')::numeric, p_raw
  );

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.receive_enquiry(text, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.receive_enquiry(text, jsonb, jsonb, jsonb) to service_role;

commit;
