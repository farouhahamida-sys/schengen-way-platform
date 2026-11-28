/*
# Telegram alerts log + notification_settings telegram_enabled column

## Purpose
1. Add a `telegram_alerts_log` table to track sent Telegram notifications and prevent duplicates.
   When the monitoring system detects a new available appointment, it checks this log before
   sending a Telegram alert. If an alert was already sent for the same appointment signature
   (country + city + category + appointment date hash), it skips the notification.
2. Add `telegram_enabled` boolean column to `notification_settings` so the admin can
   enable/disable Telegram notifications globally from the admin panel.

## Changes

### 1. New table: `telegram_alerts_log`
- `id` (uuid, PK)
- `alert_signature` (text, unique) — composite hash key: country_id|city_id|category_id|date_key
- `country_id` (uuid, FK to countries)
- `city_id` (uuid, FK to cities)
- `category_id` (uuid, FK to visa_categories)
- `appointment_details` (jsonb) — the appointment details that triggered the alert
- `chat_id` (text) — the Telegram chat ID the alert was sent to
- `message_text` (text) — the full message that was sent
- `sent_at` (timestamptz, default now())
- Unique constraint on `alert_signature` to prevent duplicates at the database level.

### 2. Column addition: `notification_settings`
- `telegram_enabled` (boolean, default false) — global toggle for Telegram notifications.

### 3. Security
- RLS enabled on `telegram_alerts_log`.
- Only `authenticated` can read (admin panel displays the log).
- Only `service_role` (edge functions) can insert.
- No anon access.
*/

-- ============================================================
-- 1. telegram_alerts_log table
-- ============================================================

CREATE TABLE IF NOT EXISTS telegram_alerts_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_signature text NOT NULL UNIQUE,
  country_id uuid REFERENCES countries(id) ON DELETE CASCADE,
  city_id uuid REFERENCES cities(id) ON DELETE CASCADE,
  category_id uuid REFERENCES visa_categories(id) ON DELETE CASCADE,
  appointment_details jsonb,
  chat_id text,
  message_text text,
  sent_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE telegram_alerts_log ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON telegram_alerts_log TO authenticated;
GRANT INSERT ON telegram_alerts_log TO service_role;

DROP POLICY IF EXISTS "auth_read_telegram_alerts" ON telegram_alerts_log;
CREATE POLICY "auth_read_telegram_alerts"
ON telegram_alerts_log FOR SELECT
TO authenticated
USING (true);

-- ============================================================
-- 2. Add telegram_enabled to notification_settings
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'notification_settings' AND column_name = 'telegram_enabled'
  ) THEN
    ALTER TABLE notification_settings ADD COLUMN telegram_enabled boolean NOT NULL DEFAULT false;
  END IF;
END $$;
