/*
# Expand status CHECK constraints for individual visa-type verification

## Why
The monitoring edge function now writes granular per-visa-type statuses
(blocked_captcha, blocked_mfa, login_required, blocked_access, login_failed,
unavailable, error) to appointment_statuses and monitoring_runs. The existing
CHECK constraints only allowed a subset of these values, so every UPDATE
silently failed — runs stayed "started" forever and individual timestamps
never updated.

## Changes
1. appointment_statuses: expand status CHECK to include all statuses the
   monitoring bot can write: available, not_available, checking, unavailable,
   blocked_captcha, blocked_mfa, login_required, blocked_access, login_failed,
   error.
2. monitoring_runs: expand status CHECK to include login_required and
   blocked_access (in addition to the existing values).
3. monitoring_jobs: no change needed — the code only sets 'running', 'error',
   'stopped', 'idle', 'paused' which are already allowed.

## Security
No RLS or policy changes. No new tables or columns. Only CHECK constraints
are widened to accept the new status strings the edge function already emits.
*/

ALTER TABLE appointment_statuses DROP CONSTRAINT IF EXISTS appointment_statuses_status_check;
ALTER TABLE appointment_statuses ADD CONSTRAINT appointment_statuses_status_check
  CHECK (status = ANY (ARRAY[
    'available'::text,
    'not_available'::text,
    'checking'::text,
    'unavailable'::text,
    'blocked_captcha'::text,
    'blocked_mfa'::text,
    'login_required'::text,
    'blocked_access'::text,
    'login_failed'::text,
    'error'::text
  ]));

ALTER TABLE monitoring_runs DROP CONSTRAINT IF EXISTS monitoring_runs_status_check;
ALTER TABLE monitoring_runs ADD CONSTRAINT monitoring_runs_status_check
  CHECK (status = ANY (ARRAY[
    'started'::text,
    'success'::text,
    'no_slot'::text,
    'error'::text,
    'blocked_captcha'::text,
    'blocked_mfa'::text,
    'login_failed'::text,
    'login_required'::text,
    'blocked_access'::text
  ]));
