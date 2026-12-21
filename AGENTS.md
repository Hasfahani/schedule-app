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
2. Use `supabase/migrations/001_schema.sql`, `002_enquiry.sql` then `003_email_enquiry.sql`
   for the SQL schema, login, Supabase adapter, RLS and private photos. Preserve
   the intake RPC, enquiry_phone and its index. Test
   anonymous denial and cross-business isolation in both directions. Give
   click-by-click setup instructions for Frankfurt, SQL, bucket, disabling signup,
   creating the Fixwerk user and profile, and setting the public client config.
3. Provide `website/planer-enquiry.js` for the website's server to save enquiries
   straight into Supabase. Test mapping, unknown-business, missing-phone,
   duplicate and Google Ads cases, and document the website integration in README.
4. Finish README with GitHub Pages deployment, website secrets, phone
   installation, onboarding another business and export backups.

## Architecture

- Use plain HTML, CSS and vanilla JavaScript ES modules. No framework, bundler or
  build step. Keep code readable, comments short and dependencies minimal.
- Serve the repository with GitHub Pages from `main` and `/ (root)` at
  https://hasfahani.github.io/schedule-app/, using `.nojekyll`. Keep all app paths
  relative so the subfolder works. No build step and no server code in this repo.
  Treat every file as public.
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
  Supabase, photo or signed URL requests.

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
  Offer the windows 10–12, 11–14, 12–15, 14–16, 15–18, 16–18 and 17–19 with no
  job limit per window, plus own times. Support configurable exact times.
  Where a business has a limit, warn on full slots and still allow booking.
- Sources are Website, Telefon, WhatsApp, Google, Google Ads, Stammkunde, Empfehlung and
  Sonstiges.

## Data and security

- Never commit secrets, real customer data or exports. Ignore node_modules,
  .dev.vars, .env*, .DS_Store and app export files. SUPABASE_URL and
  SUPABASE_SERVICE_KEY exist only as the website server's secrets. Keep the
  service key out of this app's client code, logs, examples and tests.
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
- Keep `website/planer-enquiry.js` a single server-only file with no imports,
  copied unchanged into the website's server. Validate the business ID against
  its `areaFees` before privileged writes. Accept objects, form data, field
  aliases and a honeypot. Trim and bound mapped values, require a normalized
  phone or a valid email, and use the service-only receive_enquiry RPC to
  deduplicate by business and phone (or email without a phone) for ten minutes,
  upsert the customer and insert a neu job in one transaction. Keep the original fields in raw_enquiry, including page_url, lang,
  gclid and UTM fields. A gclid, gbraid, wbraid or google/cpc pair means Google
  Ads, otherwise Website. Show the source and landing page in the inbox and
  detail view. Resolve to ok and an error on failure, never throw or expose
  database details. Tests keep its phone and email rules and area fees in sync with the app.
  The website must still send its email if saving fails.
- Map name or vorname + nachname, phone/telefon/tel, email, address/adresse/strasse,
  plz/zip, ort/city, bezirk/area, geraet/service, marke/brand,
  problem/nachricht/message, lang, and the website's _url, appliance_brand and
  landing_page.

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
- Aim for phone intake under 30 seconds. Require only name and a phone or email.
  Customers without a phone get email instead of WhatsApp and call actions. Offer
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
