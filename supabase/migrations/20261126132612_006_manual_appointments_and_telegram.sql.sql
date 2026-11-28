/*
# Manual appointments table + Telegram notification settings

## Purpose
Allow admin operators to manually enter appointment availability data (date, time, center, category, status)
which is displayed on a monthly calendar dashboard. Also add Telegram-specific notification preferences
to user profiles so users can configure their Telegram chat ID and enable Telegram alerts.

## Changes

### 1. New table: `manual_appointments`
Stores manually-entered appointment slots that appear on the dashboard calendar.
- `id` (uuid, PK)
- `country_id` (uuid, FK to countries)
- `city_id` (uuid, FK to cities)
- `category_id` (uuid, FK to visa_categories)
- `appointment_date` (date, not null) — the date of the appointment slot
- `appointment_time` (time, nullable) — the time of the appointment slot
- `center_name` (text, not null) — the TLScontact center name
- `status` (text, not null) — 'available', 'unavailable', 'pending'
- `notes` (text, nullable)
- `created_by` (uuid, FK to auth.users, nullable)
- `created_at` (timestamptz, default now())
- `updated_at` (timestamptz, default now())

### 2. Column additions: `profiles`
- `telegram_chat_id` already exists — no change needed.
- `telegram_notifications_enabled` (boolean, default false) — user-level Telegram alert toggle.

### 3. Security
- RLS enabled on `manual_appointments`.
- Public read (anon + authenticated) so the dashboard can display appointments to all visitors.
- Only authenticated users can insert/update/delete (admin-only in practice, enforced by app UI).
- Grants: SELECT to anon, authenticated; INSERT/UPDATE/DELETE to authenticated.
- Sequence grant not needed (uuid default).

### 4. Index
- Index on `appointment_date` for calendar queries.
- Index on `category_id` for filtering by visa category.
*/

-- ============================================================
-- 1. manual_appointments table
-- ============================================================

CREATE TABLE IF NOT EXISTS manual_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES visa_categories(id) ON DELETE CASCADE,
  appointment_date date NOT NULL,
  appointment_time time,
  center_name text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('available', 'unavailable', 'pending')),
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE manual_appointments ENABLE ROW LEVEL SECURITY;

-- Indexes for calendar queries
CREATE INDEX IF NOT EXISTS idx_manual_appointments_date ON manual_appointments(appointment_date);
CREATE INDEX IF NOT EXISTS idx_manual_appointments_category ON manual_appointments(category_id);
CREATE INDEX IF NOT EXISTS idx_manual_appointments_city ON manual_appointments(city_id);

-- Grants
GRANT SELECT ON manual_appointments TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON manual_appointments TO authenticated;

-- Policies: public read, authenticated write
DROP POLICY IF EXISTS "public_read_manual_appointments" ON manual_appointments;
CREATE POLICY "public_read_manual_appointments"
ON manual_appointments FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "auth_insert_manual_appointments" ON manual_appointments;
CREATE POLICY "auth_insert_manual_appointments"
ON manual_appointments FOR INSERT
TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "auth_update_manual_appointments" ON manual_appointments;
CREATE POLICY "auth_update_manual_appointments"
ON manual_appointments FOR UPDATE
TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "auth_delete_manual_appointments" ON manual_appointments;
CREATE POLICY "auth_delete_manual_appointments"
ON manual_appointments FOR DELETE
TO authenticated
USING (true);

-- ============================================================
-- 2. Add telegram_notifications_enabled to profiles
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'telegram_notifications_enabled'
  ) THEN
    ALTER TABLE profiles ADD COLUMN telegram_notifications_enabled boolean NOT NULL DEFAULT false;
  END IF;
END $$;

-- Grant update on the new column
GRANT UPDATE (telegram_notifications_enabled) ON profiles TO authenticated;
