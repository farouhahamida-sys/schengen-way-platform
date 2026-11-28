# Monitoring Automation System — Deployment Guide

## Overview

This document describes the Cloudflare Workers + Browser Rendering integration for
automated visa appointment monitoring. The system checks TLScontact for
available appointment slots without exposing client credentials, bypassing
CAPTCHA/MFA, or making automatic bookings.

## Architecture

```
Frontend (MonitoringPage / DashboardPage)
  → Supabase Edge Function (monitoring-bot)
    → Cloudflare Worker (tlscontact-monitor)
      → Cloudflare Browser Rendering binding (headless Chromium)
        → TLScontact (read-only check via real browser)
      ← Result (availability + details, NO credentials)
    ← Update DB (monitoring_runs, appointment_statuses, monitoring_bot_state)
  ← Refresh UI / send Telegram alerts
```

### Data flow

1. The **monitoring-bot** edge function runs on a schedule (pg_cron every 2 minutes)
   and iterates all 14 monitoring jobs (12 France + 2 Germany visa categories).

2. For each job, the edge function:
   - Resolves the correct TLScontact center (domain + VAC path)
   - Checks if the Cloudflare Worker is configured (`CLOUDFLARE_WORKER_URL` + `CLOUDFLARE_WORKER_TOKEN`)
   - If configured: sends credentials + center info to the Worker, which drives
     a real headless Chromium browser to log in and check the appointment calendar
   - If not configured: attempts a direct HTTP POST (which gets 403 from Cloudflare
     bot protection — this is the current state until the Worker is deployed)
   - Updates the individual `appointment_statuses` row for this visa type
   - Records the run in `monitoring_runs`

3. After all jobs are checked, the edge function updates the **general verification
   counter** (`monitoring_bot_state.total_checks`) independently.

4. If an appointment is found, a **Telegram alert** is sent to all configured chat IDs.

5. **Booking is never automatic.** The system is read-only.

## Security

- **Credentials are encrypted** at rest using pgcrypto PGP symmetric
  encryption. The encryption key (`CREDENTIAL_ENCRYPTION_KEY`) is stored as
  a Supabase edge function secret — never in the database, never in frontend code.
- **Credentials are never exposed** in API responses, logs, or the frontend.
- **The Cloudflare Worker** authenticates requests with a bearer token
  (`AUTH_TOKEN`). It never logs credentials and returns only availability data.
- **No CAPTCHA/MFA bypass.** If a security challenge is detected, the check
  returns immediately with a blocked reason.
- **No automatic bookings.** The system is read-only.
- **Browser sessions are closed** after every check to free resources.

## The Cloudflare Worker (tlscontact-monitor)

### What it does

The Worker uses the official **Cloudflare Browser Rendering API** via the
`@cloudflare/puppeteer` package. It receives a check request from the Supabase
edge function, launches a headless Chromium browser, and performs:

1. Navigate to the TLScontact login page
2. Wait for Cloudflare bot protection challenge to auto-resolve (real browser passes automatically)
3. Check for CAPTCHA — if present, return `blocked_captcha` (do NOT bypass)
4. Fill email and password fields using multiple selector strategies
5. Click the submit button
6. Wait for post-login navigation
7. Check for login error messages
8. Check for MFA challenge — if present, return `blocked_mfa` (do NOT bypass)
9. Navigate to the appointment calendar / dashboard
10. Check for available appointment slots
11. Take a screenshot for evidence
12. Close the browser and return the result

### Key difference from the old implementation

The old Worker used a third-party `browser.run` HTTP API that does not exist
in Cloudflare's official documentation. The new Worker uses:

- **`@cloudflare/puppeteer`** — Cloudflare's official fork of Puppeteer
- **`env.MYBROWSER` binding** — provisioned by the Workers Paid plan
- **`puppeteer.launch(env.MYBROWSER)`** — launches a real headless Chromium instance
- Full Puppeteer API for page navigation, element selection, form filling, and evaluation

No external API tokens or third-party services are needed. The browser binding
is provisioned by Cloudflare directly.

## Environment variables

### Supabase Edge Function secrets

| Secret | Required | Description |
|---|---|---|
| `CREDENTIAL_ENCRYPTION_KEY` | **Yes** | AES encryption key for client credentials |
| `TLSCONTACT_EMAIL` | **Yes** | TLScontact account email for the monitoring bot |
| `TLSCONTACT_PASSWORD` | **Yes** | TLScontact account password for the monitoring bot |
| `CLOUDFLARE_WORKER_URL` | **Yes** (for Worker) | URL of your deployed Cloudflare Worker |
| `CLOUDFLARE_WORKER_TOKEN` | **Yes** (for Worker) | Bearer token matching the Worker's `AUTH_TOKEN` secret |
| `SUPABASE_URL` | Auto | Pre-populated by Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Auto | Pre-populated by Supabase |

**Without `CLOUDFLARE_WORKER_URL` and `CLOUDFLARE_WORKER_TOKEN`:**
The monitoring bot reaches TLScontact's public pages but cannot log in —
TLScontact uses Cloudflare bot protection that returns HTTP 403 on automated
POST requests. Each check will correctly report `blocked_access` with an
accurate per-visa-type timestamp.

### Cloudflare Worker secrets

| Secret | Required | Description |
|---|---|---|
| `AUTH_TOKEN` | **Yes** | Bearer token for authenticating requests from the edge function |

**No `BROWSER_RUN_TOKEN` is needed.** The browser binding is provisioned by
the Workers Paid plan and accessed via `env.MYBROWSER` in the Worker code.

## Deployment steps

### 1. Prerequisites

- A Cloudflare account with **Workers Paid plan** ($5/month) — required for Browser Rendering
- Wrangler CLI installed (`npm install -g wrangler` or use `npx wrangler`)

### 2. Deploy the Cloudflare Worker

```bash
cd cloudflare-worker
npm install
npx wrangler login
npx wrangler secret put AUTH_TOKEN    # type a strong random string — save it for Step 3
npx wrangler deploy
```

Note the deployed Worker URL (e.g. `https://tlscontact-monitor.your-subdomain.workers.dev`).

### 3. Set Supabase secrets

In the Supabase dashboard (Edge Functions → Secrets), add:

```
CLOUDFLARE_WORKER_URL=https://tlscontact-monitor.your-subdomain.workers.dev
CLOUDFLARE_WORKER_TOKEN=<the same AUTH_TOKEN value you set on the Worker>
```

### 4. Verify the integration

1. Trigger a tick: the edge function will route checks through the Worker
2. Check the edge function logs for `[check] Cloudflare Worker configured — routing through Worker`
3. Check the Worker logs for `[browser]` log entries showing each step
4. Verify `appointment_statuses` timestamps update for all 14 visa types
5. Verify `monitoring_bot_state.total_checks` increments independently

### 5. Test locally (optional)

You can test the Worker locally before deploying:

```bash
cd cloudflare-worker
npx wrangler dev --remote    # --remote is required for Browser Rendering
```

Then send a test request:

```bash
curl -X POST http://localhost:8787/check \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your-auth-token>" \
  -d '{"email":"test@example.com","password":"test","country_code":"FR","city_name":"Tunis","category_name":"Tourisme","tlscontact_site":"https://visas-fr.tlscontact.com/fr-fr/login"}'
```

## What is NOT changed by the Worker deployment

- **General Verification system** — the `monitoring_bot_state` counter and
  scheduler continue independently. The Worker only replaces the TLScontact
  connection step.
- **Individual verification timestamps** — all 14 `appointment_statuses` rows
  update after every check regardless of outcome.
- **Telegram alerts** — fire when `appointment_available === true` in the
  Worker's response, identical to the direct-check path.
- **All 14 visa categories and locations** — none removed or renamed.
- **pg_cron schedule** — continues calling `/tick` every 2 minutes.

## Compliance notes

- This system performs **read-only checks** of appointment availability.
- It does **not** bypass CAPTCHA, MFA, or any access restriction.
- It does **not** make automatic bookings.
- All booking actions require explicit human approval and manual execution.
- Client credentials are encrypted at rest and never exposed in the frontend.
