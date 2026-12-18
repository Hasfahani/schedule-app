# Planer · Scheduling and website enquiries

The same app serves Fixwerk and Binfet. The browser uses a persistent Supabase
session and reads the signed-in user's profile before showing business data.
GitHub Pages hosts it as static files at `https://planer.fixwerkserviceberlin.de/`.
The website's own server saves form enquiries straight into Supabase with
[website/planer-enquiry.js](website/planer-enquiry.js). One transaction
deduplicates the enquiry, updates the customer and creates a `neu` job.

- **Demo** runs with empty browser settings or `/?demo=1`. Fixwerk is the default.
  Use `/?demo=1&business=plumber` for Binfet. Data stays in separate browser
  storage per business. Demo works offline after the first successful load.
- **Live** runs at `/` with both public settings filled in. The `business` URL
  parameter has no effect. Failed requests never switch the app to demo.
  A live installation starts at `/`. An earlier demo shortcut still opens demo.
  Check **Einstellungen** for the business, mode, version and **Abmelden**.

## Set up Supabase and sign in

Use one dedicated project for both businesses. If the project already ran the
standalone Phase 3 intake SQL, start at step 2 in that same project. Keep the
existing customers and jobs. Run each numbered migration **once**, in order.

1. In the [Supabase dashboard](https://supabase.com/dashboard), click **New project**.
   Choose your organization, enter a name, generate a database password and save it
   securely. Under **Region**, select the specific [Central EU (Frankfurt)
   region](https://supabase.com/docs/guides/platform/regions) (`eu-central-1`).
   Leave the Data API enabled. Click **Create new project** and wait for setup.
2. Open **SQL Editor → New query**. Paste all of
   [001_schema.sql](supabase/migrations/001_schema.sql) and click **Run**.
   Wait for success. Open another **New query**, paste all of
   [002_enquiry.sql](supabase/migrations/002_enquiry.sql) and click **Run**.
   Use the default `postgres` role. Stop on any SQL error.
3. Go to **Storage → Buckets → job-photos**. Confirm that **Public bucket**
   is off and the allowed type is `image/jpeg`. The first migration creates
   the bucket, its [object policies](https://supabase.com/docs/guides/storage/security/access-control)
   and the [Realtime publication](https://supabase.com/docs/guides/realtime/postgres-changes).
   In **Database → Publications → supabase_realtime**, check that `public.jobs` is enabled.
4. Open **Authentication → Sign In / Providers**. In [user signups](https://supabase.com/docs/guides/auth/general-configuration),
   turn off **Allow new users to sign up**. Keep anonymous sign-ins off and
   the Email provider enabled. Click **Save changes**.
5. Under **Authentication → URL Configuration**, set **Site URL** to
   `https://planer.fixwerkserviceberlin.de/` and click **Save changes**. Under
   **Redirect URLs → Add URL** add that same exact URL with the trailing slash.
   The app requests the root of its current origin for password resets. For
   local testing also add `http://127.0.0.1:8076/`. Sign-in works before the
   domain is live; only reset links depend on these entries. When the domain
   changes, return here, update **both** entries and remove unused addresses.
   See [Deploy step 5](#5-point-supabase-auth-to-the-domain) and
   [Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls).
6. In **Authentication → Users → Add user → Create new user**, enter the
   Fixwerk email and a strong password. Select **Auto Confirm User**, click
   **Create user**, open the user and copy the **User UID**.
7. In **SQL Editor → New query**, replace `PASTE-USER-UID` below with that UUID
   and click **Run**. Only an administrator assigns businesses. For Binfet use
   a different user and `plumber`.

   ```sql
   insert into public.profiles (user_id, business_id)
   values ('PASTE-USER-UID'::uuid, 'fixwerk');
   ```

8. Copy the project URL from **Connect** and the **anon public** key from
   **Project Settings → API Keys → Legacy API Keys**. See [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).
   In [js/config.js](js/config.js), replace the two empty strings. Leave the version line intact.

   ```js
   export const SUPABASE_URL = 'https://PROJECT_REF.supabase.co';
   export const SUPABASE_ANON_KEY = 'PASTE-ANON-PUBLIC-KEY';
   ```

   This file is public. **Never put a service key, database password or form
   secret here.** Cloudflare function bindings do not fill in static JS files.
   Save the file and serve the updated app. A hosted copy needs a new deployment.
9. In **SQL Editor → New query**, paste [rls_test.sql](supabase/tests/rls_test.sql)
   and click **Run** as `postgres`. Expect success with no rows. The script creates
   temporary test users, checks reads, writes, photo access and blocked profile
   changes in both directions, checks anonymous denial and rolls everything back.
   Run [enquiry_test.sql](supabase/tests/enquiry_test.sql) in a second query to
   verify intake. Investigate any exception before entering customer data.
10. For [password resets](https://supabase.com/docs/guides/auth/passwords), the default
    Supabase mailer only sends to members of the project's organization.
    For the technician's external address, open **Authentication → SMTP Settings**,
    enable [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp), enter your
    provider's credentials and verified sender, then save. Keep the standard
    password recovery email link.

## Deploy with GitHub Pages

GitHub Pages serves the repository root as static files. There is no build
step and no server code in this repository. The live address is
`https://planer.fixwerkserviceberlin.de/`. The app works only at that domain
root, not at `hasfahani.github.io/schedule-app/`.

**Everything in this repository is public.** The GitHub repository is public,
and Pages serves every file in it, including this README and the SQL. That is
safe only because no secret is ever committed. The Supabase service key lives
only in the website's server secrets.

### 1. Before the first deploy

- Complete Supabase steps 1–9 above, so [js/config.js](js/config.js) holds the
  project URL and the anon key.
- In [js/businesses.js](js/businesses.js), replace Fixwerk's
  `phone: '[Telefonnummer]'` and `reviewLink` with the real number and the
  Google review link. Customers see both in WhatsApp messages.
- Run `node --test`. All tests must pass.
- Commit and run `git push`. GitHub Pages publishes what is on `main`.

[CNAME](CNAME) holds the domain for GitHub Pages. [.nojekyll](.nojekyll) makes
GitHub publish the files unchanged.

### 2. Turn on GitHub Pages

1. Open [github.com/Hasfahani/schedule-app](https://github.com/Hasfahani/schedule-app)
   and click **Settings**.
2. In the left sidebar click **Pages**.
3. Under **Build and deployment → Source** choose **Deploy from a branch**.
4. Under **Branch** choose `main` and `/ (root)`, then click **Save**.
5. Open the **Actions** tab. Wait until **pages build and deployment** shows a
   green tick, usually about a minute.
6. Back in **Settings → Pages**, **Custom domain** should show
   `planer.fixwerkserviceberlin.de`. If it is empty, type it and click **Save**.
   The DNS check fails until step 3 is done.

### 3. Add the DNS record

The domain's DNS is managed at Cloudflare. This step adds one DNS record there
and nothing else.

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) and click
   `fixwerkserviceberlin.de`.
2. Open **DNS → Records** and click **Add record**.
3. Fill in:

   | Field | Value |
   | --- | --- |
   | Type | `CNAME` |
   | Name | `planer` |
   | Target | `hasfahani.github.io` |
   | Proxy status | **DNS only** (grey cloud) |
   | TTL | Auto |

4. Click **Save**. Keep the record on **DNS only**, or GitHub cannot issue the
   HTTPS certificate.
5. If the website's Worker uses a wildcard route such as
   `*fixwerkserviceberlin.de/*`, check the zone's **Workers Routes**. With
   **DNS only** the route does not apply to `planer.`, but never proxy this record.

### 4. Turn on HTTPS and protect the domain

1. In GitHub **Settings → Pages**, wait for **DNS check successful**.
2. Tick **Enforce HTTPS**. It stays greyed out until the certificate is ready,
   which can take up to an hour. Reload the page to check.
3. Recommended: verify the domain so no other GitHub account can claim
   `planer.`. Click your profile picture → **Settings → Pages → Add a domain**,
   enter `fixwerkserviceberlin.de` and click **Add domain**. GitHub shows a TXT
   record. In Cloudflare **DNS → Records → Add record**, choose **TXT** and
   paste that name and value, then save. Back on GitHub click **Verify**.

### 5. Point Supabase Auth to the domain

1. In Supabase open **Authentication → URL Configuration**.
2. Set **Site URL** to `https://planer.fixwerkserviceberlin.de/` and click
   **Save changes**.
3. Under **Redirect URLs** click **Add URL**, enter
   `https://planer.fixwerkserviceberlin.de/` and save.
4. Delete any placeholder entry with its trash icon. Keep
   `http://127.0.0.1:8076/` only while you test locally.
5. In the app sign out, tap **Passwort vergessen** and open the emailed link.
   It must open `planer.fixwerkserviceberlin.de`. External addresses need the
   custom SMTP from Supabase step 10.

### 6. Check the live site

Run these in PowerShell. Type `curl.exe`, not `curl`, which is a different
command in Windows PowerShell.

```powershell
curl.exe -sI https://planer.fixwerkserviceberlin.de/
```

Expect `HTTP/1.1 200 OK` (or `HTTP/2 200`) and `server: GitHub.com`.
`Could not resolve host` means the DNS record is missing or still spreading.

The anon key in `js/config.js` is public. Check that it cannot create
enquiries. Replace `PROJECT_REF` and `ANON_KEY` with the two values from
`js/config.js`. Nothing is written.

```powershell
$ref = 'PROJECT_REF'; $anon = 'ANON_KEY'
$body = "$env:TEMP\rpc-test.json"
'{"p_business":"fixwerk","p_customer":{"phone":"+491500000000"},"p_job":{},"p_raw":{}}' | Set-Content -Encoding ascii $body
curl.exe -s -w " HTTP %{http_code}`n" "https://$ref.supabase.co/rest/v1/rpc/receive_enquiry" -H "apikey: $anon" -H "Authorization: Bearer $anon" -H "Content-Type: application/json" --data-binary "@$body"
Remove-Item $body
```

Expect `HTTP 401` (or `403`) with `"code":"42501"` and `permission denied`.
`{"ok":true}` means the anon key can write enquiries. Stop, then run the last
`revoke` and `grant` lines of [002_enquiry.sql](supabase/migrations/002_enquiry.sql)
in the SQL Editor and repeat the check.

### Shipping updates

1. Change the code. In [sw.js](sw.js) raise `cacheName` (for example `v8` to
   `v9`) and in [js/config.js](js/config.js) raise `version`. Without the
   cache bump, installed phones keep the old files.
2. Run `node --test`, commit and push `main`. GitHub publishes within about a
   minute. The **Actions** tab shows the progress.
3. On the phone close the app completely and open it twice. **Einstellungen**
   shows the new version.

To undo a bad release, run `git revert HEAD` and push. That publishes the
previous state again.

## Install on the phone

Always install from `https://planer.fixwerkserviceberlin.de/`. A link with
`?demo=1` installs the demo instead.

**iPhone (Safari)**

1. Open **Safari** and enter `planer.fixwerkserviceberlin.de`. Wait for the login.
2. Tap **Teilen** (the square with the arrow) in the toolbar.
3. Scroll down and tap **Zum Home-Bildschirm**. If it is missing, tap
   **Aktionen bearbeiten** and add it.
4. Check the name and tap **Hinzufügen**.
5. Open the new icon and sign in once. The installed app keeps its own
   login, separate from Safari.

**Android (Chrome)**

1. Open **Chrome** and enter `planer.fixwerkserviceberlin.de`. Wait for the login.
2. Tap **⋮** at the top right, then **App installieren**. On some phones it is
   **Zum Startbildschirm hinzufügen → Installieren**.
3. Confirm with **Installieren**. The icon appears on the home screen.
4. Open it and sign in if asked.

To test, switch on airplane mode and open the app. It must start and show the
offline banner. Saving stays disabled until the connection returns.

## Check the live app

From the repository root, run `python -m http.server 8076 --bind 127.0.0.1`
and open `http://127.0.0.1:8076/` for local browser testing. Keep secrets
outside this directory. Use the HTTPS address on a phone.

- Sign in at **Planer** and reload. Check the name and **Live** in **Einstellungen**.
  Sign out, choose **Passwort vergessen**, open the emailed link, set a password
  and verify it by signing out and in again.
- Leave **Anfragen** open and send the website form with a test phone number.
  Check the toast, count, source, landing page and customer history. Sending
  the same number again within ten minutes must leave the count unchanged.
  Background the app, send another number and return to check the fallback refresh.
- Save a job, add a photo and check it again after reloading. The browser compresses
  each JPEG to at most 1600 px on its longest edge. Private links last 15 minutes.
  The JSON export includes image data. Protect downloads as customer records.
- Start a new job, type a name and phone, then enable airplane mode. Check the
  banner and disabled save button. Reconnect and save the same draft. Keep the
  form open until it saves. Live drafts are held in memory only.
- Schedule tomorrow, mark a reminder and move the time. The reminder should be
  open again. Check `/?demo=1` separately for fictional data.

## Website enquiry handling

A transaction lock serializes submissions for the same business and normalized
phone. The indexed `jobs.enquiry_phone` keeps that original phone even if the
customer's contact changes. Another submission within ten minutes returns
`{"ok":true,"duplicate":true}` without modifying either table. After ten minutes
the next submission creates a new job linked to the same customer. Blank fields
do not erase existing details. Without a name, a new customer's phone is used
as the display name. Missing language defaults to German for new customers.

## Connect the website

The website's Worker saves each enquiry straight into Supabase, in the
background. Its email and Telegram messages work exactly as before, even if
saving fails. Enquiries without a phone number (email only) are not saved in
the app, because the app identifies customers by phone. They still arrive by email.

[website/planer-enquiry.js](website/planer-enquiry.js) is a single file with no
imports. It maps the website's fields, normalizes the phone, picks Website or
Google Ads, prefills the area fee and calls the `receive_enquiry` function.
It never throws and never returns database details.

### 1. Add the server secrets to the website Worker

The service key bypasses all row security and can read and change every
business's data. It belongs only in the website Worker's secrets, never in a
file, a browser or a log.

1. In [dash.cloudflare.com](https://dash.cloudflare.com) open **Workers & Pages**
   and click the website Worker (`reparatur-berlin`).
2. Open **Settings → Variables and Secrets** and click **Add**.
3. Add both as type **Secret**, so later `wrangler deploy` runs keep them:

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | Project URL from Supabase **Connect**, e.g. `https://PROJECT_REF.supabase.co` |
   | `SUPABASE_SERVICE_KEY` | Server secret key (`sb_secret_…`) or legacy `service_role` key from **Project Settings → API Keys** |

4. Click **Deploy**.

If the key ever leaks, create a new secret key in Supabase **Project Settings
→ API Keys**, replace it here and delete the old one.

### 2. Add the module to the website code

1. Copy `website/planer-enquiry.js` unchanged into the website repo's `worker/`
   folder. Copy it again whenever this file changes.
2. In `worker/lead.js` add the import at the top:

   ```js
   import { saveEnquiry } from './planer-enquiry.js';
   ```

3. In `handleLead`, directly after `const lead = buildLead(fields, lang);`, add:

   ```js
   // Save to the scheduling app in the background. Email does not wait for it.
   if (fields.phone) {
       const planer = saveEnquiry(env, { ...fields, lang }).then((result) => {
           if (!result.ok) console.error(`lead ${lead.id}: planer ${result.error}`);
       });
       if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(planer);
   }
   ```

4. Test and deploy the website as usual.

The website's `_url` becomes the landing page, `appliance_brand` the brand and
`address` the street. Click IDs in the page address count as Google Ads. For a
different website handler, call `saveEnquiry(env, fields)` after validation
and do not make the email wait for it.

## Add the next business

All businesses share one app, one Supabase project and one address. The
signed-in user's profile decides which business and branding appear. RLS keeps
the data apart, so no SQL change is needed. The example below uses the ID `elektro`.

1. Collect from the owner: name, short name, city, phone, website, Google
   review link, brand colour, services, brands (or none), areas with fees,
   opening hours, slot length and jobs per slot, sources, whether partners
   take jobs, and the de/en message texts. Ask about anything missing.
2. In [js/businesses.js](js/businesses.js), copy the whole `const plumber = { … };`
   block, paste it below and rename it `const elektro = { … };`. Edit every field.
   - `hours`: one `['08:00', '17:00']` pair per weekday, `0` is Sunday, `null` is closed.
   - `slots`: `length` in minutes, `capacity` jobs per slot, `exact: true` for
     exact start times instead of time windows.
   - `areas`: `fee: null` when the business has no travel fee.
   - `flags.partnerJobs`: `true` only if partners take jobs.
   - `examples: []`, or fictional demo jobs added in [js/examples.js](js/examples.js).
   - `templates`: only the placeholders `{name}`, `{service}`, `{date}`,
     `{weekday}`, `{slot_start}`, `{slot_end}`, `{fee}`, `{phone}`, `{review_link}`.
3. Add the ID to `export const businesses = { fixwerk, plumber, elektro };`.
   Use lowercase letters only. The database accepts `a-z`, `0-9`, `-` and `_`.
4. Serve the repo locally and open `http://127.0.0.1:8076/?demo=1&business=elektro`.
   Check every screen, the fee prefill and the WhatsApp texts.
5. Raise `cacheName` in `sw.js` and `version` in `js/config.js`, run
   `node --test`, commit and push. Cloudflare deploys it.
6. In Supabase open **Authentication → Users → Add user → Create new user**,
   enter their email and password, select **Auto Confirm User** and copy the
   **User UID**. In **SQL Editor** run:

   ```sql
   insert into public.profiles (user_id, business_id)
   values ('PASTE-USER-UID'::uuid, 'elektro');
   ```

7. Send the owner the address and the [phone install steps](#install-on-the-phone).
   GitHub Pages gives one repository one domain, so all businesses use
   `planer.fixwerkserviceberlin.de`. After login the app shows their own name
   and colour.
8. For a website form, add their area fees to `areaFees` in
   [website/planer-enquiry.js](website/planer-enquiry.js). `node --test` checks that they
   match. Their website server then calls `saveEnquiry(env, fields, 'elektro')`.
   That server needs the service key, which opens every business's data, so
   only connect website code you run yourself.

## Monthly backup

Keep your own copy each month. Supabase backups depend on the plan, and Free
projects can pause after a period without use. Check the current terms on your Supabase
organization's **Billing** page.

On the first working day of each month, preferably on a computer:

1. Open `https://planer.fixwerkserviceberlin.de/` and sign in.
2. Tap the small gear icon (**Einstellungen**).
3. Under **Daten exportieren** tap **Alle Daten als JSON**. This saves
   `fixwerk-YYYY-MM-DD-backup.json` with all customers, jobs and photos.
4. Tap **Kunden als CSV** and **Aufträge als CSV**. This saves
   `…-customers.csv` and `…-jobs.csv`, which open in Excel.
5. Move the three files to one encrypted place, such as an encrypted USB stick
   or an encrypted cloud folder. Never send them by email or WhatsApp, and never
   put them in this repository. `.gitignore` blocks these file names as a safety net.
6. Check that the JSON file is not tiny and contains recent jobs.
7. Delete backups older than 12 months. Keep customer data no longer than needed.

Each login exports only its own business. The app has no import button. The
JSON file is a complete record for rebuilding data in Supabase with SQL.

## Test the website module

Run `node --test` in this repo for dependency-free tests. They cover field
mapping, unknown businesses, missing phones, the honeypot, Google Ads,
duplicates, hidden database errors, and that the module's phone rule and area
fees match the app.

In a **test** Supabase project, run [enquiry_test.sql](supabase/tests/enquiry_test.sql)
in the SQL Editor after both migrations. It checks real inserts, role
restrictions, the ten-minute boundary, customer reuse and tenant separation,
and rolls back all test records.

To send one real enquiry from this computer into the test project, run this in
PowerShell from the repo root. `Read-Host` keeps the key out of the command history.

```powershell
$env:SUPABASE_URL = 'https://TEST_PROJECT_REF.supabase.co'
$env:SUPABASE_SERVICE_KEY = Read-Host 'Service key of the TEST project'
node --input-type=module -e "const m = await import('./website/planer-enquiry.js'); console.log(await m.saveEnquiry(process.env, { name: 'Demo Kunde', phone: '0176 1234567', service: 'Backofen', _url: 'https://fixwerkserviceberlin.de/ofen?gclid=test' }))"
Remove-Item Env:SUPABASE_SERVICE_KEY, Env:SUPABASE_URL
```

The first run prints `{ ok: true }`. Running it again within ten minutes prints
`{ ok: true, duplicate: true }`. Check the result in the SQL Editor:

```sql
select j.id, j.status, j.source, j.page_url as landing_page,
       j.customer_id, c.name, c.phone
from public.jobs j join public.customers c
  on c.business_id = j.business_id and c.id = j.customer_id
where j.business_id = 'fixwerk' and c.phone = '+491761234567'
order by j.created_at desc;
```

Expect one `neu` job with source **Google Ads**.

## Enquiry fields

`saveEnquiry(env, fields, businessId)` accepts a plain object, `FormData` or
`URLSearchParams`. `businessId` defaults to `fixwerk` and must be a key of
`areaFees`. A valid phone is required. Aliases:

| App field | Accepted names |
| --- | --- |
| Name | `name`, or `vorname` + `nachname` |
| Phone | `phone`, `telefon`, `tel` |
| Email | `email` |
| Street | `address`, `adresse`, `strasse` |
| Postcode, city, area | `plz` / `zip`, `ort` / `city`, `bezirk` / `area` |
| Appliance, brand, model | `geraet` / `service`, `marke` / `brand` / `appliance_brand`, `modell` / `model` |
| Problem | `problem`, `nachricht`, `message` |
| Language | `lang`, `language` (`de` or `en`) |
| Landing page | `page_url`, `_url`, `landing_page`, `source_page` |

A filled `_honey`, `honeypot`, `_gotcha` or `bot-field` returns `{ ok: true }`
without a write. A `gclid`, `gbraid` or `wbraid` (in the fields or the page
address), or the pair `utm_source=google` and `utm_medium=cpc`, selects
**Google Ads**. Otherwise the source is **Website**. All submitted fields are
kept in `jobs.raw_enquiry`, plus `page_url` when it came under another name.
The inbox and job details show the landing page host and path without query
parameters or fragments.
