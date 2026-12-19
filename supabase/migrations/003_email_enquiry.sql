-- Apply after 002_enquiry.sql. A customer needs a phone or an email, and the
-- website may submit either. Existing data stays unchanged.
begin;

-- Email-only customers have no phone. NULLs never collide in unique (business_id, phone).
alter table public.customers alter column phone drop not null;
alter table public.customers add constraint customers_phone_or_email
  check ((phone is not null and phone <> '') or btrim(email) <> '');
create index if not exists customers_email
  on public.customers (business_id, lower(btrim(email))) where btrim(email) <> '';

-- Like enquiry_phone: keeps the submitted email for the ten-minute duplicate check.
alter table public.jobs add column if not exists enquiry_email text;
create index if not exists jobs_recent_email_enquiries
  on public.jobs (business_id, enquiry_email, created_at desc) where enquiry_email is not null;

create or replace function public.receive_enquiry(
  p_business text, p_customer jsonb, p_job jsonb, p_raw jsonb
) returns jsonb
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  phone_key text := nullif(btrim(p_customer->>'phone'), '');
  email_key text := lower(nullif(btrim(p_customer->>'email'), ''));
  customer_key uuid;
begin
  if phone_key is null and email_key is null then
    raise exception 'phone or email required' using errcode = '22023';
  end if;

  -- One lock per contact. With READ COMMITTED, a waiting retry sees the
  -- preceding transaction's insert. The phone wins when both are given.
  perform pg_advisory_xact_lock(hashtextextended(
    p_business || ':' || coalesce(phone_key, 'email:' || email_key), 0));
  if phone_key is not null then
    if exists (
      select 1 from public.jobs
      where business_id = p_business and enquiry_phone = phone_key
        and created_at > now() - interval '10 minutes'
    ) then
      return jsonb_build_object('ok', true, 'duplicate', true);
    end if;
  elsif exists (
    select 1 from public.jobs
    where business_id = p_business and enquiry_email = email_key
      and created_at > now() - interval '10 minutes'
  ) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;

  if phone_key is not null then
    -- A customer who first wrote by email gets this phone instead of a duplicate.
    if email_key is not null and not exists (
      select 1 from public.customers where business_id = p_business and phone = phone_key
    ) then
      update public.customers set phone = phone_key
      where id = (
        select id from public.customers
        where business_id = p_business and phone is null and lower(btrim(email)) = email_key
        order by created_at desc limit 1
      );
    end if;

    insert into public.customers as c (business_id, name, phone, email, street, zip, city, area, language)
    values (
      p_business, coalesce(nullif(p_customer->>'name', ''), phone_key), phone_key,
      coalesce(p_customer->>'email', ''), coalesce(p_customer->>'street', ''),
      coalesce(p_customer->>'zip', ''), coalesce(p_customer->>'city', ''),
      coalesce(p_customer->>'area', ''), coalesce(p_customer->>'language', 'de')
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
  else
    -- Email only: reuse the newest customer with this email, else create one.
    select id into customer_key from public.customers
    where business_id = p_business and lower(btrim(email)) = email_key
    order by created_at desc limit 1;

    if customer_key is null then
      insert into public.customers (business_id, name, phone, email, street, zip, city, area, language)
      values (
        p_business, coalesce(nullif(p_customer->>'name', ''), btrim(p_customer->>'email')), null,
        btrim(p_customer->>'email'), coalesce(p_customer->>'street', ''),
        coalesce(p_customer->>'zip', ''), coalesce(p_customer->>'city', ''),
        coalesce(p_customer->>'area', ''), coalesce(p_customer->>'language', 'de')
      )
      returning id into customer_key;
    else
      update public.customers c set
        name = coalesce(nullif(p_customer->>'name', ''), c.name),
        street = coalesce(nullif(p_customer->>'street', ''), c.street),
        zip = coalesce(nullif(p_customer->>'zip', ''), c.zip),
        city = coalesce(nullif(p_customer->>'city', ''), c.city),
        area = coalesce(nullif(p_customer->>'area', ''), c.area),
        language = coalesce(p_customer->>'language', c.language)
      where c.id = customer_key;
    end if;
  end if;

  insert into public.jobs (
    business_id, customer_id, enquiry_phone, enquiry_email, status, source,
    service, brand, model, problem, fee, raw_enquiry
  ) values (
    p_business, customer_key, phone_key, email_key, 'neu', p_job->>'source',
    p_job->>'service', p_job->>'brand', p_job->>'model', p_job->>'problem',
    (p_job->>'fee')::numeric, p_raw
  );

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.receive_enquiry(text, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.receive_enquiry(text, jsonb, jsonb, jsonb) to service_role;

commit;
