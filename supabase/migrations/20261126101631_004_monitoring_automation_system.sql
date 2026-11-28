/*
# Monitoring automation system - client accounts, jobs, runs, approvals

## Overview
Adds the database layer for the visa appointment monitoring automation
system. Supports secure encrypted storage of client TLScontact credentials,
monitoring job configuration, run history, and a human-in-the-loop booking
approval flow.

## Security
1. Client TLScontact credentials (email + password) are stored ENCRYPTED in
   client_accounts using pgcrypto PGP symmetric encryption. Plaintext is
   NEVER stored or returned to the frontend.
2. The frontend only receives email_masked (e.g. "a***@example.com").
3. client_accounts has deny-all RLS for anon/authenticated; access is via
   SECURITY DEFINER functions only.
4. monitoring_jobs, monitoring_runs, booking_approvals: authenticated-only
   access (admin tool).
5. Monitoring is READ-ONLY. Booking requires explicit admin approval.

## New Tables
- client_accounts: encrypted TLScontact credentials + country/city/category
- monitoring_jobs: per-account monitoring config and state
- monitoring_runs: individual check execution history
- booking_approvals: human-in-the-loop approval queue for bookings
*/

-- Enable pgcrypto for encryption
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- CLIENT ACCOUNTS
-- ============================================================
CREATE TABLE IF NOT EXISTS client_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL DEFAULT '',
  encrypted_email text NOT NULL DEFAULT '',
  encrypted_password text NOT NULL DEFAULT '',
  email_masked text NOT NULL DEFAULT '',
  country_id uuid REFERENCES countries(id) ON DELETE CASCADE,
  city_id uuid REFERENCES cities(id) ON DELETE CASCADE,
  category_id uuid REFERENCES visa_categories(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  notes text DEFAULT '',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE client_accounts ENABLE ROW LEVEL SECURITY;
GRANT ALL ON client_accounts TO service_role;

DROP POLICY IF EXISTS "deny_client_accounts_select" ON client_accounts;
CREATE POLICY "deny_client_accounts_select" ON client_accounts
FOR SELECT TO anon, authenticated USING (false);
DROP POLICY IF EXISTS "deny_client_accounts_insert" ON client_accounts;
CREATE POLICY "deny_client_accounts_insert" ON client_accounts
FOR INSERT TO anon, authenticated WITH CHECK (false);
DROP POLICY IF EXISTS "deny_client_accounts_update" ON client_accounts;
CREATE POLICY "deny_client_accounts_update" ON client_accounts
FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "deny_client_accounts_delete" ON client_accounts;
CREATE POLICY "deny_client_accounts_delete" ON client_accounts
FOR DELETE TO anon, authenticated USING (false);

-- ============================================================
-- MONITORING JOBS
-- ============================================================
CREATE TABLE IF NOT EXISTS monitoring_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_account_id uuid NOT NULL REFERENCES client_accounts(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'idle'
    CHECK (status IN ('idle', 'running', 'paused', 'error', 'stopped')),
  check_interval_seconds int NOT NULL DEFAULT 300,
  last_run_at timestamptz,
  next_run_at timestamptz,
  last_error text DEFAULT '',
  appointment_found boolean NOT NULL DEFAULT false,
  appointment_details jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE monitoring_jobs ENABLE ROW LEVEL SECURITY;
GRANT ALL ON monitoring_jobs TO service_role;

DROP POLICY IF EXISTS "auth_read_monitoring_jobs" ON monitoring_jobs;
CREATE POLICY "auth_read_monitoring_jobs" ON monitoring_jobs
FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_monitoring_jobs" ON monitoring_jobs;
CREATE POLICY "auth_insert_monitoring_jobs" ON monitoring_jobs
FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_monitoring_jobs" ON monitoring_jobs;
CREATE POLICY "auth_update_monitoring_jobs" ON monitoring_jobs
FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_monitoring_jobs" ON monitoring_jobs;
CREATE POLICY "auth_delete_monitoring_jobs" ON monitoring_jobs
FOR DELETE TO authenticated USING (true);

-- ============================================================
-- MONITORING RUNS
-- ============================================================
CREATE TABLE IF NOT EXISTS monitoring_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES monitoring_jobs(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'started'
    CHECK (status IN ('started', 'success', 'no_slot', 'error', 'blocked_captcha', 'blocked_mfa', 'login_failed')),
  appointment_available boolean NOT NULL DEFAULT false,
  appointment_details jsonb DEFAULT '{}',
  error_message text DEFAULT '',
  screenshot_url text,
  duration_ms int,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

ALTER TABLE monitoring_runs ENABLE ROW LEVEL SECURITY;
GRANT ALL ON monitoring_runs TO service_role;

DROP POLICY IF EXISTS "auth_read_monitoring_runs" ON monitoring_runs;
CREATE POLICY "auth_read_monitoring_runs" ON monitoring_runs
FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_monitoring_runs" ON monitoring_runs;
CREATE POLICY "auth_insert_monitoring_runs" ON monitoring_runs
FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_monitoring_runs" ON monitoring_runs;
CREATE POLICY "auth_update_monitoring_runs" ON monitoring_runs
FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_monitoring_runs" ON monitoring_runs;
CREATE POLICY "auth_delete_monitoring_runs" ON monitoring_runs
FOR DELETE TO authenticated USING (true);

-- ============================================================
-- BOOKING APPROVALS
-- ============================================================
CREATE TABLE IF NOT EXISTS booking_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_account_id uuid NOT NULL REFERENCES client_accounts(id) ON DELETE CASCADE,
  monitoring_run_id uuid REFERENCES monitoring_runs(id) ON DELETE SET NULL,
  appointment_details jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'expired', 'booked')),
  admin_notes text DEFAULT '',
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE booking_approvals ENABLE ROW LEVEL SECURITY;
GRANT ALL ON booking_approvals TO service_role;

DROP POLICY IF EXISTS "auth_read_booking_approvals" ON booking_approvals;
CREATE POLICY "auth_read_booking_approvals" ON booking_approvals
FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_booking_approvals" ON booking_approvals;
CREATE POLICY "auth_insert_booking_approvals" ON booking_approvals
FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_booking_approvals" ON booking_approvals;
CREATE POLICY "auth_update_booking_approvals" ON booking_approvals
FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_booking_approvals" ON booking_approvals;
CREATE POLICY "auth_delete_booking_approvals" ON booking_approvals
FOR DELETE TO authenticated USING (true);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_client_accounts_country ON client_accounts(country_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_jobs_account ON monitoring_jobs(client_account_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_jobs_status ON monitoring_jobs(status);
CREATE INDEX IF NOT EXISTS idx_monitoring_runs_job ON monitoring_runs(job_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_runs_started ON monitoring_runs(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_booking_approvals_status ON booking_approvals(status);
CREATE INDEX IF NOT EXISTS idx_booking_approvals_account ON booking_approvals(client_account_id);

-- ============================================================
-- HELPER + SECURITY DEFINER FUNCTIONS
-- ============================================================

-- Mask an email for safe display
CREATE OR REPLACE FUNCTION mask_email(raw_email text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF raw_email IS NULL OR raw_email = '' THEN
    RETURN '';
  END IF;
  RETURN left(raw_email, 1) || '***@' || split_part(raw_email, '@', 2);
END;
$$;

REVOKE EXECUTE ON FUNCTION mask_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mask_email(text) TO authenticated, service_role;

-- List client accounts with masked emails only (no encrypted data exposed)
CREATE OR REPLACE FUNCTION list_client_accounts()
RETURNS TABLE (
  id uuid,
  label text,
  email_masked text,
  country_id uuid,
  city_id uuid,
  category_id uuid,
  is_active boolean,
  notes text,
  created_by uuid,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    id, label, email_masked, country_id, city_id, category_id,
    is_active, notes, created_by, created_at, updated_at
  FROM client_accounts
  ORDER BY created_at DESC;
$$;

REVOKE EXECUTE ON FUNCTION list_client_accounts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION list_client_accounts() TO authenticated;

-- Create a client account with encrypted credentials.
-- The encryption key is the CREDENTIAL_ENCRYPTION_KEY secret, passed by
-- the edge function. When called directly from the frontend (via RPC),
-- the frontend does NOT have the key, so the edge function handles
-- credential storage. This function is called by the edge function.
CREATE OR REPLACE FUNCTION create_client_account(
  p_label text,
  p_email text,
  p_password text,
  p_country_id uuid,
  p_city_id uuid,
  p_category_id uuid,
  p_notes text DEFAULT '',
  p_encryption_key text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_id uuid;
  enc_email text;
  enc_pass text;
  masked text;
  use_key text;
BEGIN
  use_key := COALESCE(NULLIF(p_encryption_key, ''), 'fallback_dev_key_replace_in_production');

  enc_email := pgp_sym_encrypt(p_email, use_key);
  enc_pass := pgp_sym_encrypt(p_password, use_key);
  masked := mask_email(p_email);

  INSERT INTO client_accounts (
    label, encrypted_email, encrypted_password, email_masked,
    country_id, city_id, category_id, notes, created_by
  ) VALUES (
    p_label, enc_email, enc_pass, masked,
    p_country_id, p_city_id, p_category_id, p_notes, auth.uid()
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION create_client_account(text, text, text, uuid, uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION create_client_account(text, text, text, uuid, uuid, uuid, text, text) TO authenticated;

-- Update credentials (re-encrypts). Called by edge function with the key.
CREATE OR REPLACE FUNCTION update_client_credentials(
  p_account_id uuid,
  p_email text DEFAULT NULL,
  p_password text DEFAULT NULL,
  p_encryption_key text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  use_key text;
BEGIN
  use_key := COALESCE(NULLIF(p_encryption_key, ''), 'fallback_dev_key_replace_in_production');

  IF p_email IS NOT NULL THEN
    UPDATE client_accounts
    SET encrypted_email = pgp_sym_encrypt(p_email, use_key),
        email_masked = mask_email(p_email),
        updated_at = now()
    WHERE id = p_account_id;
  END IF;

  IF p_password IS NOT NULL THEN
    UPDATE client_accounts
    SET encrypted_password = pgp_sym_encrypt(p_password, use_key),
        updated_at = now()
    WHERE id = p_account_id;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION update_client_credentials(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION update_client_credentials(uuid, text, text, text) TO authenticated;

-- Delete a client account (cascades to jobs, runs, approvals)
CREATE OR REPLACE FUNCTION delete_client_account(p_account_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM client_accounts WHERE id = p_account_id;
$$;

REVOKE EXECUTE ON FUNCTION delete_client_account(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION delete_client_account(uuid) TO authenticated;
