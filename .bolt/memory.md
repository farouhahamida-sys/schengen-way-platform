# Project memory

## Product intent & audience

- Visa appointment monitoring tool for TLScontact, layering automated availability checking onto an existing app.
- Existing app already has authentication, a database, and visa categories — these must be preserved.
- Audience is an operator/admin who manages multiple client TLScontact accounts and must approve any booking action manually.

## Brand personality & voice

- Secure, trust-first, operational/admin-focused.
- Communicates guarantees clearly: encryption, no secret exposure, no CAPTCHA/MFA bypass, no auto-booking.

## Visual design & UX direction

- Vite + React + JSX, Tailwind CSS, Lucide React icons; `@/` path alias for imports (see `.bolt/prompt`).
- New admin surface: "Surveillance auto" nav entry with three tabs — Client accounts, Monitoring jobs, Booking approvals.
- Client account emails are always masked in the UI (e.g. `a***@example.com`); passwords never surface in frontend or API responses.
- Interaction patterns: start/stop monitoring per account, manual check triggers, run history logging, pending booking approvals requiring explicit approve/reject.
- Aesthetic aim: production-grade, distinctive, not cookie-cutter (per `.bolt/prompt`).

## Decisions, constraints & rationale

- Cloudflare Workers + Browser Run integration drives automated TLScontact slot checks.
- Supabase backend with RLS deny-all on `client_accounts`; only SECURITY DEFINER functions access credentials.
- Credentials encrypted at rest via pgcrypto AES; encryption key is a server-only secret.
- Cloudflare Worker returns only availability data; never logs credentials.
- CAPTCHA/MFA challenges are detected and flagged, never bypassed.
- Booking approvals are mark-only; no automated booking is ever performed — operator completes bookings manually.
- Artifacts: `cloudflare-worker/` (deploy with `wrangler deploy`), `MONITORING_DEPLOYMENT.md` deployment guide.
- Required Supabase secrets: `CREDENTIAL_ENCRYPTION_KEY`, `CLOUDFLARE_WORKER_URL`, `CLOUDFLARE_WORKER_TOKEN`.
- Required Worker secrets: `AUTH_TOKEN`, `BROWSER_RUN_TOKEN`.

## Open questions & assumptions

- Operator must still set Supabase secrets, deploy the Worker, and set Worker secrets to activate the system.
- Deploy tooling can cache state and may require trivial file modifications to force change detection.
- If additional permissions/connections are needed later, they must be requested explicitly with precise authorization instructions.