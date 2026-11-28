/*
# Monitoring Bot System

## Overview
Creates a global monitoring bot state table and modifies monitoring_jobs
to support bot-managed jobs without requiring client accounts. Seeds
monitoring targets for the four required visa categories.

## New Tables
- `monitoring_bot_state`: Single-row table tracking global bot status.

## Modified Tables
- `monitoring_jobs`: 
  - `client_account_id` made nullable (bot-managed jobs don't need it)
  - Added `bot_managed` boolean
  - Added `target_country_id`, `target_city_id`, `target_category_id` uuid columns

## Security
- RLS enabled on `monitoring_bot_state` with SELECT for all,
  UPDATE/INSERT for authenticated.
*/

-- ============================================================
-- monitoring_bot_state table
-- ============================================================
CREATE TABLE IF NOT EXISTS monitoring_bot_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'stopped',
  check_interval_seconds integer NOT NULL DEFAULT 300,
  last_check_at timestamptz,
  next_check_at timestamptz,
  last_error text DEFAULT '',
  total_checks integer DEFAULT 0,
  total_appointments_found integer DEFAULT 0,
  started_at timestamptz,
  stopped_at timestamptz,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE monitoring_bot_state ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON monitoring_bot_state TO anon, authenticated;
GRANT UPDATE ON monitoring_bot_state TO authenticated;
GRANT INSERT ON monitoring_bot_state TO authenticated;

DROP POLICY IF EXISTS "anon_select_bot_state" ON monitoring_bot_state;
CREATE POLICY "anon_select_bot_state"
ON monitoring_bot_state FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_update_bot_state" ON monitoring_bot_state;
CREATE POLICY "authenticated_update_bot_state"
ON monitoring_bot_state FOR UPDATE
TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "authenticated_insert_bot_state" ON monitoring_bot_state;
CREATE POLICY "authenticated_insert_bot_state"
ON monitoring_bot_state FOR INSERT
TO authenticated WITH CHECK (true);

INSERT INTO monitoring_bot_state (status, check_interval_seconds)
SELECT 'stopped', 300
WHERE NOT EXISTS (SELECT 1 FROM monitoring_bot_state);

-- ============================================================
-- Modify monitoring_jobs for bot-managed jobs
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'monitoring_jobs' AND column_name = 'bot_managed') THEN
    ALTER TABLE monitoring_jobs ADD COLUMN bot_managed boolean DEFAULT false;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'monitoring_jobs' AND column_name = 'target_country_id') THEN
    ALTER TABLE monitoring_jobs ADD COLUMN target_country_id uuid;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'monitoring_jobs' AND column_name = 'target_city_id') THEN
    ALTER TABLE monitoring_jobs ADD COLUMN target_city_id uuid;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'monitoring_jobs' AND column_name = 'target_category_id') THEN
    ALTER TABLE monitoring_jobs ADD COLUMN target_category_id uuid;
  END IF;
END $$;

-- Make client_account_id nullable (bot-managed jobs don't use it)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'monitoring_jobs' AND column_name = 'client_account_id'
      AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE monitoring_jobs ALTER COLUMN client_account_id DROP NOT NULL;
  END IF;
END $$;

-- ============================================================
-- Seed bot-managed monitoring jobs for the four target categories
-- France / Tunis
-- ============================================================
DO $$
DECLARE
  v_france_id uuid := '74074fa8-6db0-4327-be6f-1399179dcf9a';
  v_tunis_fr_id uuid := 'a03667c8-e625-4089-a4a2-5e9a56ff2cbb';
  v_tourisme_primo_id uuid := '908d8717-cfc8-4471-9dec-7f24d5138d63';
  v_tourisme_vise_id uuid := '5ff8c434-3442-43fd-aca5-c2b74eb44531';
  v_visite_primo_id uuid := '08091ba3-f397-4a19-b33a-bfe099886ff4';
  v_visite_vise_id uuid := '56fd0cfc-b62e-4275-9c6e-70447f296f15';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM monitoring_jobs WHERE bot_managed = true AND target_category_id = v_tourisme_primo_id) THEN
    INSERT INTO monitoring_jobs (client_account_id, status, check_interval_seconds, bot_managed, target_country_id, target_city_id, target_category_id)
    VALUES (NULL, 'idle', 300, true, v_france_id, v_tunis_fr_id, v_tourisme_primo_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM monitoring_jobs WHERE bot_managed = true AND target_category_id = v_tourisme_vise_id) THEN
    INSERT INTO monitoring_jobs (client_account_id, status, check_interval_seconds, bot_managed, target_country_id, target_city_id, target_category_id)
    VALUES (NULL, 'idle', 300, true, v_france_id, v_tunis_fr_id, v_tourisme_vise_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM monitoring_jobs WHERE bot_managed = true AND target_category_id = v_visite_primo_id) THEN
    INSERT INTO monitoring_jobs (client_account_id, status, check_interval_seconds, bot_managed, target_country_id, target_city_id, target_category_id)
    VALUES (NULL, 'idle', 300, true, v_france_id, v_tunis_fr_id, v_visite_primo_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM monitoring_jobs WHERE bot_managed = true AND target_category_id = v_visite_vise_id) THEN
    INSERT INTO monitoring_jobs (client_account_id, status, check_interval_seconds, bot_managed, target_country_id, target_city_id, target_category_id)
    VALUES (NULL, 'idle', 300, true, v_france_id, v_tunis_fr_id, v_visite_vise_id);
  END IF;
END $$;
