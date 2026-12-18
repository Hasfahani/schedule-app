# Planer · Scheduling and website enquiries

The same app serves Fixwerk and Binfet. The browser uses a persistent Supabase
session and reads the signed-in user's profile before showing business data.
The website's server-side handler posts to `/api/enquiry`. One transaction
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

## Deploy to Cloudflare Pages

Pages serves the repository root as static files, plus one Pages Function at
`/api/enquiry`. There is no build step. The live address is
`https://planer.fixwerkserviceberlin.de/`.

**Everything in this repository is public.** The GitHub repository is public,
and Pages serves every file in the root, including this README and the SQL.
That is safe only because no secret is ever committed. Secrets live only in
Cloudflare and Supabase.

### 1. Before the first deploy

- Complete Supabase steps 1–9 above, so [js/config.js](js/config.js) holds the
  project URL and the anon key.
- In [js/businesses.js](js/businesses.js), replace Fixwerk's
  `phone: '[Telefonnummer]'` and `reviewLink` with the real number and the
  Google review link. Customers see both in WhatsApp messages.
- Run `node --test`. All tests must pass.
- Commit, then run `git push -u origin main`. Cloudflare deploys from GitHub,
  not from this computer. Do not run `wrangler pages deploy` in the working
  folder: it uploads whatever lies there, including untracked local files.

### 2. Connect the repository

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) with the
   account that holds the `fixwerkserviceberlin.de` zone.
2. In the sidebar open **Workers & Pages** (in newer dashboards under
   **Compute**). Click **Create application**.
3. Choose **Pages → Import an existing Git repository**. If only Worker options
   appear, click **Looking to deploy Pages? Get started**.
4. Click **Connect GitHub**. In the GitHub window pick your account, choose
   **Only select repositories → schedule-app** and click **Install & Authorize**.
5. Back in Cloudflare, select `schedule-app` and click **Begin setup**.
6. Fill in the form and leave the environment variables empty for now:

   | Field | Value |
   | --- | --- |
   | Project name | `fixwerk-planer` (gives `fixwerk-planer.pages.dev`) |
   | Production branch | `main` |
   | Framework preset | `None` |
   | Build command | leave empty |
   | Build output directory | `/` |
   | Root directory (advanced) | leave empty |

7. Click **Save and Deploy** and wait for **Success**. Click **Continue to
   project** and open the `pages.dev` link. The **Planer** login must appear.
   Pages finds `functions/` by itself and serves `/api/enquiry`.

### 3. Set the server variables

1. In the project open **Settings → Variables and Secrets**.
2. For **Production**, click **Add** and create these three entries. See
   [Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/)
   and [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

   | Name | Type | Value |
   | --- | --- | --- |
   | `SUPABASE_URL` | Text | Project URL from Supabase **Connect**, e.g. `https://PROJECT_REF.supabase.co` |
   | `SUPABASE_SERVICE_KEY` | Secret | Server secret key (`sb_secret_…`) or legacy `service_role` key from **Project Settings → API Keys** |
   | `FORM_SECRET` | Secret | Random value, generated with the command below |

3. Click **Save**.
4. Variables reach only new deployments. Open **Deployments**, then on the
   latest production deployment click **⋯ → Retry deployment**.
5. Leave **Preview** empty. Preview deployments then answer `401` and never
   write live data.

Generate `FORM_SECRET` locally and paste the output into Cloudflare. Paste the
same value into the website project, see [Website form handler](#website-form-handler).
Use a different value for local tests.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Never put either secret in `js/config.js`, public files, browser JavaScript,
form fields or logs. Anyone holding the form secret can submit for any
configured business, so keep it in website server code you control.

### 4. Add planer.fixwerkserviceberlin.de

1. In the Pages project open **Custom domains → Set up a custom domain**.
2. Enter `planer.fixwerkserviceberlin.de` and click **Continue**.
3. The zone already uses Cloudflare nameservers, so Cloudflare offers to create
   the record. Click **Activate domain**. It adds a proxied
   `CNAME planer → fixwerk-planer.pages.dev`.
4. Wait until the status shows **Active**, including the certificate. This
   usually takes a few minutes. Then open `https://planer.fixwerkserviceberlin.de/`.

- Never create the CNAME by hand before step 2. A CNAME without the Pages
  entry returns error 522. If the zone is in another Cloudflare account, finish
  step 2 first, then add the CNAME in that account under **DNS → Records**.
- If the website's Worker uses a wildcard route such as
  `*fixwerkserviceberlin.de/*`, it also catches `planer.`. Check under the zone's
  **Workers Routes** and narrow it to the website's own hosts.

### 5. Point Supabase Auth to the domain

1. In Supabase open **Authentication → URL Configuration**.
2. Set **Site URL** to `https://planer.fixwerkserviceberlin.de/` and click
   **Save changes**.
3. Under **Redirect URLs** click **Add URL**, enter
   `https://planer.fixwerkserviceberlin.de/` and save.
4. Delete any `pages.dev` or placeholder entry with its trash icon. Keep
   `http://127.0.0.1:8076/` only while you test locally.
5. In the app sign out, tap **Passwort vergessen** and open the emailed link.
   It must open `planer.fixwerkserviceberlin.de`. External addresses need the
   custom SMTP from Supabase step 10.

### 6. Check the live endpoint

Run this in PowerShell. Type `curl.exe`, not `curl`, which is a different
command in Windows PowerShell. It sends a wrong secret and writes nothing.

```powershell
curl.exe -si https://planer.fixwerkserviceberlin.de/api/enquiry -H "X-Form-Secret: wrong" -d "business_id=fixwerk"
```

Expect status `401` and the body `{"ok":false,"error":"Unauthorized"}`.

| Result | Meaning |
| --- | --- |
| `401` with that JSON | Correct |
| `404` or an HTML page | The function is missing. Check the build log and that `functions/api/enquiry.js` is on `main`. |
| `405` | The request was a GET. `-d` makes it a POST. |
| `Could not resolve host` | The custom domain is not active yet. |

To confirm that the real secret is set, without writing data, use an unknown
business. `Read-Host` keeps the secret out of the command history.

```powershell
$secret = Read-Host 'FORM_SECRET'
curl.exe -s https://planer.fixwerkserviceberlin.de/api/enquiry -H "X-Form-Secret: $secret" -d "business_id=unknown&tel=01761234567"
```

`{"ok":false,"error":"Unknown business_id"}` means the secret matched. `401`
means the variable is missing or the deployment was not retried. Then run
the full test in [Check the live app](#check-the-live-app).

### Shipping updates

1. Change the code. In [sw.js](sw.js) raise `cacheName` (for example `v7` to
   `v8`) and in [js/config.js](js/config.js) raise `version`. Without the
   cache bump, installed phones keep the old files.
2. Run `node --test`, commit and push `main`. Cloudflare deploys within a minute.
3. On the phone close the app completely and open it twice. **Einstellungen**
   shows the new version.

To undo a bad release, open **Deployments**, pick the previous production
deployment and click **⋯ → Rollback to this deployment**.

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
outside this directory. Use the HTTPS Pages address on a phone.

- Sign in at **Planer** and reload. Check the name and **Live** in **Einstellungen**.
  Sign out, choose **Passwort vergessen**, open the emailed link, set a password
  and verify it by signing out and in again.
- Leave **Anfragen** open and send the sample request below using the same project's
  server credentials. Check the toast, count, source, landing page and customer
  history. Repeating the phone within ten minutes must leave the count unchanged.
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

## Website form handler

Keep the existing Resend email path. In the **website** Worker or Pages Function,
set the same encrypted `FORM_SECRET`. Replace the sample host below with the
scheduling app's HTTPS origin. Call this helper with the Cloudflare execution
context, environment and the complete validated form fields as a plain object.
Pass through `page_url`, `lang`, `gclid`, `utm_source`, `utm_medium` and
`utm_campaign` if available. Forward text fields only.

```js
async function forwardEnquiry(env, fields) {
  const response = await fetch('https://planer.fixwerkserviceberlin.de/api/enquiry', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Form-Secret': env.FORM_SECRET
    },
    body: JSON.stringify({ ...fields, business_id: 'fixwerk' }),
    redirect: 'manual',
    signal: AbortSignal.timeout(7000)
  });
  if (!response.ok || !(await response.json()).ok) throw new Error('Forwarding failed');
}

// Inside the website handler, after validation and before the existing email code.
// In Pages Functions use context.waitUntil and context.env in place of ctx and env.
ctx.waitUntil(forwardEnquiry(env, fields).catch(() => {
  console.warn('Scheduling app did not accept the enquiry.');
}));
// Continue the existing Resend call and return its normal response.
```

Forwarding runs in the background. The email must still go out if forwarding
times out or fails. Do not copy the browser's headers into this call. The API
does not enable CORS and rejects requests carrying Origin or Sec-Fetch-Site.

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
   For their own subdomain, repeat [Deploy step 4](#4-add-planerfixwerkserviceberlinde)
   with the new name and add its URL under Supabase **Redirect URLs**.
8. If they have a website form, its server handler posts with
   `business_id: 'elektro'` as in [Website form handler](#website-form-handler).
   All businesses share one `FORM_SECRET`, so only add it to website code you run.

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

## Local verification with PowerShell

Run `node --test` in the repo for dependency-free tests. In the test project's
SQL Editor, run [enquiry_test.sql](supabase/tests/enquiry_test.sql) after both migrations to
check real inserts, role restrictions, the ten-minute boundary, reuse and
tenant separation. It rolls back all test records.

For Wrangler, run the following in a PowerShell terminal from the repo root.
The temporary working copy keeps `.dev.vars` outside the static directory,
even if a separate demo server is serving the repo root. When editing the
function, repeat the copy step to refresh the working copy.

```powershell
$testDir = Join-Path $env:TEMP 'schedule-enquiry-local'
New-Item -ItemType Directory -Force -Path "$testDir\public" | Out-Null
Copy-Item -LiteralPath .\functions, .\js -Destination $testDir -Recurse -Force
if (!(Test-Path "$testDir\.dev.vars")) {
  Copy-Item .\.dev.vars.example "$testDir\.dev.vars"
}
Set-Location $testDir
notepad.exe .dev.vars
```

Fill the three blank values with the test project URL, its server key and a
local random secret. Use single-line values without quotes. Save and close
the editor. Start the API server from that same directory.

```powershell
npx --yes wrangler@4.176.0 pages dev public --ip 127.0.0.1 --port 8788 --compatibility-date 2026-01-01
```

In a second PowerShell terminal run these curl commands. The first call creates
test data. Repeat it with another phone number to run a fresh test.

```powershell
$vars = Join-Path $env:TEMP 'schedule-enquiry-local\.dev.vars'
$secret = ((Get-Content $vars | Where-Object { $_ -like 'FORM_SECRET=*' }) -split '=', 2)[1]
$url = 'http://127.0.0.1:8788/api/enquiry'

# 200, ok true. Check the Google Ads job and customer in Supabase.
curl.exe -si $url -H "X-Form-Secret: $secret" --data-urlencode "business_id=fixwerk" --data-urlencode "name=Demo Kunde" --data-urlencode "telefon=0176 1234567" --data-urlencode "geraet=Backofen" --data-urlencode "page_url=https://fixwerkserviceberlin.de/ofen" --data-urlencode "gclid=test-click"

# 200, duplicate true. Same number in international format within ten minutes.
curl.exe -si $url -H "X-Form-Secret: $secret" -d "business_id=fixwerk&tel=00491761234567"

# 401, then 400 and 400
curl.exe -si $url -H "X-Form-Secret: wrong" -d "business_id=fixwerk"
curl.exe -si $url -H "X-Form-Secret: $secret" -d "business_id=unknown&tel=01761234567"
curl.exe -si $url -H "X-Form-Secret: $secret" -d "business_id=fixwerk"
```

Check the result in SQL Editor. The two successful responses above should
produce one row for a fresh test number.

```sql
select j.id, j.status, j.source, j.page_url as landing_page,
       j.customer_id, c.name, c.phone
from public.jobs j join public.customers c
  on c.business_id = j.business_id and c.id = j.customer_id
where j.business_id = 'fixwerk' and c.phone = '+491761234567'
order by j.created_at desc;
```

Stop Wrangler with Ctrl+C. Remove the temporary `.dev.vars` when finished.

## Request fields

The endpoint accepts a JSON object, URL-encoded fields or multipart text fields
up to 64 KiB. Provide `business_id` and a valid phone. Form aliases include
`vorname` + `nachname`, `telefon` / `tel`, `adresse` / `strasse`, `plz`,
`ort`, `bezirk`, `geraet`, `marke`, `modell` and `nachricht` / `message`.
A filled `_honey`, `honeypot` or `_gotcha` field returns success without a write.

A nonempty `gclid` or the pair `utm_source=google` and `utm_medium=cpc`
selects **Google Ads**. Otherwise the source is **Website**. The complete
submitted object is retained in `jobs.raw_enquiry`. The inbox and job details
show the landing page host and path without query parameters or fragments.
Failures return `{"ok":false,"error":"…"}` without database diagnostics.
