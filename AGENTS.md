# Scheduling app

Maintain one scheduling app for German trade businesses. Preserve the plumber demo
and support Fixwerk in the same codebase. Keep scope to the requested features.
Ask the owner about missing source material, settings or ambiguous requirements.

## Work in phases

Read the repository and any `reference/*.html` before changing the app.
At each phase boundary, run applicable checks, inspect the staged diff for secrets,
commit with a clear message, report results and exact manual tests, then stop.
Wait for explicit approval before starting the next phase.

0. Review the repo, report working and missing pieces, propose structure and data
   model, and establish these rules and ignore patterns.
1. Implement both businesses, all screens and flows in demo mode, the installable
   PWA and helper tests. Check both businesses and their data isolation.
2. Use `supabase/migrations/001_schema.sql` then `002_enquiry.sql`
   for the SQL schema, login, Supabase adapter, RLS and private photos. Preserve
   the intake RPC, enquiry_phone and its index. Test
   anonymous denial and cross-business isolation in both directions. Give
   click-by-click setup instructions for Frankfurt, SQL, bucket, disabling signup,
   creating the Fixwerk user and profile, and setting the public client config.
3. Add the enquiry endpoint and a placeholder-only `.dev.vars.example`. Test with
   `wrangler pages dev`, include wrong-secret and unknown-business tests, and give
   a runnable curl example. Document the server-side website fetch in README.
4. Finish README with Cloudflare Pages deployment, environment variables, custom
   subdomain, phone installation, onboarding another business and export backups.

## Architecture

- Use plain HTML, CSS and vanilla JavaScript ES modules. No framework, bundler or
  build step. Keep code readable, comments short and dependencies minimal.
- Serve the repository root on Cloudflare Pages with no build command and output
  `/`. Put Pages Functions in `functions/`. Treat static files as public.
- Use Supabase in EU Frankfurt for Postgres, Auth and Storage. Pin supabase-js
  to an exact CDN version. Only the public URL and anon key go in `js/config.js`.
- Configure all business differences in `js/businesses.js`, keyed by business ID
  (`fixwerk`, `plumber`). Include names, phone, website, theme, UI language,
  services with badges and hints, brands, areas with group fees, weekday hours,
  slot rules, sources, de/en templates, review link and flags. Preserve existing
  plumber settings. Keep business-specific logic out of screens.
- Screens call only `js/data.js` for data. Provide listJobs, getJob, saveJob,
  listCustomers, findCustomerByPhone, saveCustomer, uploadPhoto and exportAll
  through interchangeable `data-local.js` and `data-supabase.js` adapters.
- Use demo mode when Supabase is unconfigured or `?demo=1` is set. Keep realistic
  fictional sample data, localStorage and reset separate per business. Allow
  `?business=fixwerk` and `?business=plumber` only in demo mode. Never mix live
  data with demo storage or fall back to demo after a live request fails.
  Default to Fixwerk. Both the Binfet GitHub repo and the local klempner-demo
  folder are read-only references. Never change, commit or push to either.
- Provide manifest.json, SVG and 192/512 PNG icons and a configured theme colour.
  Cache only allowlisted static shell files in the service worker. Never cache
  Supabase, photo, signed URL or `/api` requests.

## Fixwerk configuration for Phase 1

- Fixwerk Haushaltsgeräte Service Berlin, short name Fixwerk, website
  fixwerkserviceberlin.de, placeholder phone, German UI and `partnerJobs: true`.
- Services are Waschmaschine, Geschirrspüler, Backofen, Herd/Kochfeld, Trockner,
  Dunstabzugshaube and Kochfeld mit Abzug (BORA/Miele). Give the last a small
  high-value badge. Show “Nur Elektrogeräte, keine Gasgeräte” for Herd/Kochfeld
  and Backofen.
- Brands are Miele, Bosch, Siemens, AEG, Neff, Bauknecht, BORA, Samsung, LG, Beko,
  Gorenje and Sonstige.
- Berlin (€9.99) covers Mitte, Friedrichshain-Kreuzberg, Pankow,
  Charlottenburg-Wilmersdorf, Spandau, Steglitz-Zehlendorf, Tempelhof-Schöneberg,
  Neukölln, Treptow-Köpenick, Marzahn-Hellersdorf, Lichtenberg and Reinickendorf.
- Umland (€28.99) covers Potsdam, Teltow, Kleinmachnow, Falkensee, Bernau,
  Schönefeld, Königs Wusterhausen, Hennigsdorf, Oranienburg and Sonstiges Umland.
  Prefill fees from area and allow per-job overrides.
- Hours are Mon–Sat 08:00–20:00, Sunday closed, with no holiday blocking.
  Default to two-hour slots with two jobs each. Support configurable exact times.
  Warn on full slots and still allow booking.
- Sources are Website, Telefon, WhatsApp, Google, Google Ads, Stammkunde, Empfehlung and
  Sonstiges.

## Data and security

- Never commit secrets, real customer data or exports. Ignore node_modules,
  .dev.vars, .env* and .DS_Store. Use server environment variables for
  FORM_SECRET, SUPABASE_URL and SUPABASE_SERVICE_KEY. Keep privileged keys and
  form secrets out of client code, logs, examples and tests.
- Use persistent Supabase email/password sessions, logout and no public signup.
  The owner provisions users and profiles. Resolve live business identity from
  the signed-in user's profile. Never trust a URL or client-supplied tenant ID.
- In `supabase/migrations/001_schema.sql`, enable RLS on profiles, customers, jobs, job_photos
  and require Storage’s built-in RLS. Deny anonymous access. Scope reads and writes to
  `current_business_id()`, a SECURITY DEFINER function using auth.uid(), qualified
  names and a fixed search path. Prevent profile self-reassignment. Enforce
  same-business customer and job references at the database level.
- Use UUIDs, timestamps, unique (business_id, phone) on customers, a jobs
  updated_at trigger and jobs indexes on (business_id, appointment_date) and
  (business_id, status). Store appointment_date as date, slot times as HH:MM,
  fee as numeric and raw_enquiry as JSONB. Use only neu, geplant, warten_auf_teil,
  erledigt and abgesagt. Keep done_by (selbst/partner) and partner_name internal.
- Store jobs.reminder_sent_at as nullable timestamptz. Clear it on changes to
  appointment_date, slot_start or slot_end in both adapters and the SQL trigger.
- Compress photos in the browser to JPEG with longest side at most 1600 px.
  Use the private job-photos bucket, path `{business_id}/{job_id}/{uuid}.jpg`,
  tenant-scoped object policies and signed URLs for viewing.
- In `functions/api/enquiry.js`, accept server-to-server POST only. Compare
  X-Form-Secret to FORM_SECRET in constant time. Validate business_id against
  the config before privileged writes. Support JSON, form data, field aliases
  and a honeypot. Trim and bound mapped values, require a normalized phone,
  use the service-only receive_enquiry RPC to deduplicate by business and phone
  for ten minutes, upsert the customer and insert a neu job in one transaction.
  Keep the original payload in raw_enquiry, including page_url, lang, gclid and
  UTM fields. A gclid or google/cpc pair means Google Ads, otherwise Website.
  Show the source and landing page in the inbox and detail view.
  Return JSON with ok and an error on failure. Never enable CORS.
  The website must still send its email if forwarding fails.
- Map name or vorname + nachname, phone/telefon/tel, email, address/adresse/strasse,
  plz/zip, ort/city, bezirk/area, geraet/service, marke/brand,
  problem/nachricht/message and lang.

## UI and checks

- German mobile-first UI for one-handed use. Use controls at least 44 px,
  input fonts at least 16 px, visible focus, and light/dark prefers-color-scheme.
  Show loading states and friendly German network/offline errors. Retain form
  input until save succeeds. Render untrusted values with textContent or safe
  DOM APIs. Escape interpolated HTML and never insert raw data via innerHTML.
- Bottom navigation is Heute, Anfragen, Kalender, Kunden and +. Use a small
  settings icon. Include today's sorted jobs and quick actions, tomorrow's
  reminders marked on tap, open enquiry counts, scheduling and confirmation,
  day/week calendar, customer search and full history.
- Aim for phone intake under 30 seconds. Require only name and phone. Offer
  existing customer matches and prefill, with large service, brand and area
  chips. Support full job edits, work notes, status, camera/gallery, partner
  details when enabled and review requests after completion. Settings include
  business name, logout, customer/jobs CSV and full JSON exports, phone install
  instructions for iPhone/Android and version.
- Put pure date, slot, phone and template helpers in `js/lib/`. Test with
  `node --test` without dependencies. Use Europe/Berlin for all dates. Never use
  toISOString() for date-only values. Test midnight, DST and slot boundaries.
- Normalize German phones to +49… for storage and use digits only in wa.me.
  Choose confirmation, reminder, on-the-way and review templates by customer
  language (de/en). Use formal German Sie, encode links and allow only name,
  service, date, weekday, slot_start, slot_end, fee, phone and review_link as
  placeholders. Never include partner details in customer communications.
