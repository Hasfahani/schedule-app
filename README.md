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
   `https://YOUR-PAGES-PROJECT.pages.dev/`, replacing the placeholder with your
   actual scheduler address. Click **Save changes**. Under **Redirect URLs → Add URL**
   add that same exact URL with the trailing slash. The app requests the root of
   its current origin for password resets. For local testing add `http://127.0.0.1:8076/`.
   When the domain changes, return here, update **both** entries and remove
   unused addresses. Use the planner URL, separate from the website form URL.
   See [Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls).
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

## Cloudflare Pages settings for this app

In **Workers & Pages → scheduling app → Settings → Variables and Secrets**,
add exactly these three bindings for production. Encrypt the two secrets,
save, then deploy again. For preview deployments use separate test values.
See [Cloudflare Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/)
and [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

| Name | Type | Value |
| --- | --- | --- |
| `SUPABASE_URL` | Text | Project URL from Supabase Connect, e.g. `https://PROJECT_REF.supabase.co` |
| `SUPABASE_SERVICE_KEY` | Encrypted secret | Project server secret key or legacy `service_role` JWT from Supabase Settings → API Keys |
| `FORM_SECRET` | Encrypted secret | A random secret shared only with the trusted website form handler |

Generate a new shared secret locally with the following command and save its
output in the two server environments. Use separate values for local and live tests.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Only the scheduling app needs the Supabase server key. Never put either secret
in `js/config.js`, public files, browser JavaScript, form fields or logs. A holder
of the shared secret can submit for any configured business. Set the business ID
in trusted server code after reading the form.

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
