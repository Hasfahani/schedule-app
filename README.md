# Scheduling app · Website enquiries

The website's server-side form handler posts to `/api/enquiry`. One Supabase RPC
checks for duplicates, upserts a customer by business and normalized phone and
creates a `neu` job. The emailed enquiry remains independent of this integration.

This checkout still runs the browser app in **local demo mode**. Use Supabase
to verify incoming jobs until Phase 2 adds authenticated reads. A fresh Fixwerk
demo shows a fictional Google Ads enquiry under **Anfragen → Lena Fischer**.
Existing local data is left alone. Demo and database records never mix.

## Database setup

In the intended Supabase project, open **SQL Editor → New query**, paste
[the intake SQL](supabase/enquiry.sql) and run it once. It creates the customers
and jobs tables if missing, enables RLS, and permits only `service_role` to call
`receive_enquiry` through the API. It does not grant browser access. Keep the
function and its index when adding Phase 2. Use a separate test project for trials.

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
SQL Editor, run [tests/enquiry.sql](tests/enquiry.sql) after the intake SQL to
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
select j.id, j.status, j.source, j.raw_enquiry->>'page_url' as landing_page,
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
