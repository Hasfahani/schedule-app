-- Standalone intake prerequisites for a project that has not run Phase 2 yet.
-- Both tables stay closed to browser roles until authenticated policies exist.
begin;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id text not null,
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  email text not null default '',
  street text not null default '',
  zip text not null default '',
  city text not null default '',
  area text not null default '',
  language text not null default 'de' check (language in ('de', 'en')),
  notes text not null default '',
  unique (business_id, phone),
  unique (business_id, id)
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  business_id text not null,
  customer_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  service text not null default '',
  brand text not null default '',
  model text not null default '',
  problem text not null default '',
  source text not null,
  status text not null default 'neu'
    check (status in ('neu', 'geplant', 'warten_auf_teil', 'erledigt', 'abgesagt')),
  appointment_date date,
  slot_start text,
  slot_end text,
  reminder_sent_at timestamptz,
  fee numeric(10,2),
  done_by text not null default 'selbst' check (done_by in ('selbst', 'partner')),
  partner_name text not null default '',
  work_notes text not null default '',
  raw_enquiry jsonb,
  foreign key (business_id, customer_id) references public.customers (business_id, id)
);

alter table public.customers enable row level security;
alter table public.jobs enable row level security;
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
