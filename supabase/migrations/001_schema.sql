-- Supabase provides auth.users, auth.uid(), the API roles and Storage (with RLS).
begin;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  business_id text not null check (business_id ~ '^[a-z0-9_-]+$')
);

-- These two tables may already contain enquiries from the standalone intake.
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

alter table public.jobs
  add column page_url text generated always as (raw_enquiry->>'page_url') stored,
  add column lang text generated always as (raw_enquiry->>'lang') stored,
  add column gclid text generated always as (raw_enquiry->>'gclid') stored,
  add column utm_source text generated always as (raw_enquiry->>'utm_source') stored,
  add column utm_medium text generated always as (raw_enquiry->>'utm_medium') stored,
  add column utm_campaign text generated always as (raw_enquiry->>'utm_campaign') stored,
  add unique (business_id, id),
  add check (slot_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add check (slot_end ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add check (status <> 'geplant' or (appointment_date is not null and slot_start is not null));

create index jobs_schedule on public.jobs (business_id, appointment_date);
create index jobs_status on public.jobs (business_id, status);

create table public.job_photos (
  id uuid primary key default gen_random_uuid(),
  business_id text not null,
  job_id uuid not null,
  path text not null unique,
  created_at timestamptz not null default now(),
  foreign key (business_id, job_id) references public.jobs (business_id, id),
  check (path = business_id || '/' || job_id::text || '/' || id::text || '.jpg')
);

create function public.touch_job() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  if (new.appointment_date, new.slot_start, new.slot_end)
      is distinct from (old.appointment_date, old.slot_start, old.slot_end) then
    new.reminder_sent_at := null;
  end if;
  return new;
end;
$$;
create trigger jobs_updated before update on public.jobs
  for each row execute function public.touch_job();

create function public.current_business_id() returns text
language sql stable security definer set search_path = '' as $$
  select business_id from public.profiles where user_id = auth.uid()
$$;
revoke all on function public.current_business_id() from public, anon;
grant execute on function public.current_business_id() to authenticated;

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.jobs enable row level security;
alter table public.job_photos enable row level security;

revoke all on public.profiles, public.customers, public.jobs, public.job_photos
  from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update on public.customers, public.jobs to authenticated;
grant select, insert on public.job_photos to authenticated;

create policy own_profile on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) and business_id = (select public.current_business_id()));
create policy own_customers on public.customers to authenticated
  using (business_id = (select public.current_business_id()))
  with check (business_id = (select public.current_business_id()));
create policy own_jobs on public.jobs to authenticated
  using (business_id = (select public.current_business_id()))
  with check (business_id = (select public.current_business_id()));
create policy own_photos on public.job_photos to authenticated
  using (business_id = (select public.current_business_id()))
  with check (business_id = (select public.current_business_id()));

-- One transaction for the intake/edit form. Row locks merge partial patches with
-- the latest data. Only the authenticated profile chooses the business.
create function public.save_job(p_job jsonb, p_customer jsonb default null)
returns public.jobs language plpgsql security invoker set search_path = '' as $$
declare
  tenant text := public.current_business_id();
  c public.customers;
  j public.jobs;
begin
  if tenant is null then raise insufficient_privilege; end if;
  if p_job->>'id' is not null then
    select * into strict j from public.jobs
      where business_id = tenant and id = (p_job->>'id')::uuid for update;
  end if;
  j := jsonb_populate_record(j, p_job);

  if p_customer is not null then
    if p_customer->>'id' is not null then
      select * into strict c from public.customers
        where business_id = tenant and id = (p_customer->>'id')::uuid for update;
    end if;
    c := jsonb_populate_record(c, p_customer);
    insert into public.customers (id, business_id, name, phone, street, city, zip, area, email, language, notes)
    values (coalesce(c.id, gen_random_uuid()), tenant, c.name, c.phone, coalesce(c.street, ''),
      coalesce(c.city, ''), coalesce(c.zip, ''), coalesce(c.area, ''), coalesce(c.email, ''),
      coalesce(c.language, 'de'), coalesce(c.notes, ''))
    on conflict (business_id, id) do update set
      name = excluded.name, phone = excluded.phone, street = excluded.street, city = excluded.city,
      zip = excluded.zip, area = excluded.area, email = excluded.email, language = excluded.language,
      notes = excluded.notes
    returning id into j.customer_id;
  end if;

  insert into public.jobs (id, business_id, customer_id, service, brand, model, problem, source,
    status, appointment_date, slot_start, slot_end, reminder_sent_at, fee, done_by, partner_name, work_notes)
  values (coalesce(j.id, gen_random_uuid()), tenant, j.customer_id, coalesce(j.service, ''),
    coalesce(j.brand, ''), coalesce(j.model, ''), coalesce(j.problem, ''), coalesce(j.source, 'Telefon'),
    coalesce(j.status, 'neu'), j.appointment_date, j.slot_start, j.slot_end, j.reminder_sent_at,
    j.fee, coalesce(j.done_by, 'selbst'), coalesce(j.partner_name, ''), coalesce(j.work_notes, ''))
  on conflict (business_id, id) do update set
    customer_id = excluded.customer_id, service = excluded.service, brand = excluded.brand,
    model = excluded.model, problem = excluded.problem, source = excluded.source, status = excluded.status,
    appointment_date = excluded.appointment_date, slot_start = excluded.slot_start, slot_end = excluded.slot_end,
    reminder_sent_at = excluded.reminder_sent_at, fee = excluded.fee, done_by = excluded.done_by,
    partner_name = excluded.partner_name, work_notes = excluded.work_notes
  returning * into j;
  return j;
end;
$$;
revoke all on function public.save_job(jsonb, jsonb) from public, anon;
grant execute on function public.save_job(jsonb, jsonb) to authenticated;

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('job-photos', 'job-photos', false, array['image/jpeg'])
on conflict (id) do update set public = false, allowed_mime_types = excluded.allowed_mime_types;

-- Storage owns storage.objects and enables RLS. Only allow new JPEGs and reads.
create function public.own_job_photo(object_name text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select split_part(object_name, '/', 1) = public.current_business_id()
    and object_name ~ '^[a-z0-9_-]+/[0-9a-f-]+/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]jpg$'
    and exists (
      select 1 from public.jobs
      where business_id = public.current_business_id() and id::text = split_part(object_name, '/', 2)
    )
$$;
revoke all on function public.own_job_photo(text) from public, anon;
grant execute on function public.own_job_photo(text) to authenticated;
create policy read_job_photo on storage.objects for select to authenticated
  using (bucket_id = 'job-photos' and public.own_job_photo(name));
create policy upload_job_photo on storage.objects for insert to authenticated
  with check (bucket_id = 'job-photos' and public.own_job_photo(name));

do $$
begin
  if not exists (select from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select from pg_publication_tables where pubname = 'supabase_realtime'
                 and schemaname = 'public' and tablename = 'jobs') then
    alter publication supabase_realtime add table public.jobs;
  end if;
end;
$$;
commit;
