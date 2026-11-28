/*
# Tunisia Visa Alert - Initial Schema

## Overview
Creates the complete database schema for the Tunisia Visa Alert platform,
a visa appointment monitoring system supporting France (Tunis, Sfax) and
Germany (Tunis) with multiple visa categories.

## New Tables

1. **countries** — Countries offering visa appointments (France, Germany)
   - id (uuid, PK)
   - name (text, unique) — Country name
   - code (text, unique) — ISO-style code (FR, DE)
   - flag_emoji (text) — Emoji flag for display
   - is_active (boolean, default true)
   - created_at (timestamptz)

2. **cities** — Cities where visa centers are located
   - id (uuid, PK)
   - country_id (uuid, FK → countries)
   - name (text) — City name
   - is_active (boolean, default true)
   - created_at (timestamptz)

3. **visa_categories** — Types of visa appointments
   - id (uuid, PK)
   - name (text, unique) — Category name (Tourism, Family Visit, Business, etc.)
   - name_ar (text) — Arabic name
   - name_fr (text) — French name
   - description (text)
   - is_active (boolean, default true)
   - created_at (timestamptz)

4. **appointment_statuses** — Monitoring records for each country/city/category combination
   - id (uuid, PK)
   - country_id (uuid, FK → countries)
   - city_id (uuid, FK → cities)
   - category_id (uuid, FK → visa_categories)
   - status (text) — 'available', 'not_available', 'checking'
   - last_checked_at (timestamptz) — Last monitoring check time
   - next_check_at (timestamptz) — Scheduled next check
   - notes (text)
   - updated_at (timestamptz)
   - created_at (timestamptz)
   - UNIQUE constraint on (country_id, city_id, category_id)

5. **status_history** — Historical log of status changes for monitoring
   - id (uuid, PK)
   - appointment_status_id (uuid, FK → appointment_statuses)
   - status (text) — Status at this point in time
   - checked_at (timestamptz)
   - screenshot_url (text, nullable) — Dated screenshot when available
   - notes (text, nullable)

6. **profiles** — Extended user profile data (linked to auth.users)
   - id (uuid, PK, FK → auth.users)
   - full_name (text)
   - phone (text, nullable) — Phone number for SMS alerts
   - telegram_chat_id (text, nullable) — Telegram chat ID
   - preferred_language (text, default 'fr') — 'fr' or 'ar'
   - is_admin (boolean, default false) — Admin flag
   - created_at (timestamptz)
   - updated_at (timestamptz)

7. **user_subscriptions** — User alert subscriptions for specific country/city/category
   - id (uuid, PK)
   - user_id (uuid, FK → auth.users)
   - country_id (uuid, FK → countries)
   - city_id (uuid, FK → cities)
   - category_id (uuid, FK → visa_categories)
   - is_active (boolean, default true) — Alert on/off
   - notify_telegram (boolean, default false)
   - notify_sms (boolean, default false)
   - notify_email (boolean, default true)
   - notify_push (boolean, default true)
   - created_at (timestamptz)
   - updated_at (timestamptz)

8. **alert_history** — Log of alerts sent to users
   - id (uuid, PK)
   - user_id (uuid, FK → auth.users)
   - subscription_id (uuid, FK → user_subscriptions)
   - appointment_status_id (uuid, FK → appointment_statuses)
   - status (text) — The status that triggered the alert
   - channels (text[]) — Channels used (telegram, sms, email, push)
   - sent_at (timestamptz)
   - success (boolean, default true)

9. **notification_settings** — Global notification config (admin-managed)
   - id (uuid, PK)
   - telegram_bot_token (text, nullable)
   - sms_provider (text, nullable)
   - email_from (text, nullable)
   - push_enabled (boolean, default true)
   - updated_at (timestamptz)

10. **activity_log** — Admin activity tracking
    - id (uuid, PK)
    - user_id (uuid, FK → auth.users, nullable)
    - action (text) — Description of action
    - entity_type (text, nullable)
    - entity_id (uuid, nullable)
    - created_at (timestamptz)

## Security

### RLS Policies
- **countries, cities, visa_categories**: Public read for anon+authenticated; write admin-only via service_role.
- **appointment_statuses, status_history**: Public read for anon+authenticated; write admin-only.
- **profiles**: Users read/update own profile; admin reads all via service_role.
- **user_subscriptions**: Users CRUD own subscriptions only.
- **alert_history**: Users read own history; admin reads all via service_role.
- **notification_settings**: Public read; admin write via service_role.
- **activity_log**: Admin read only via service_role.

### Grants
- anon+authenticated: SELECT on public-facing tables (countries, cities, visa_categories, appointment_statuses, status_history, notification_settings)
- authenticated: CRUD on own user_subscriptions, profiles, alert_history
- service_role: full access on all tables for admin operations and edge functions
*/

-- ============================================================
-- COUNTRIES
-- ============================================================
CREATE TABLE IF NOT EXISTS countries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  code text UNIQUE NOT NULL,
  flag_emoji text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE countries ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON countries TO anon, authenticated;
GRANT ALL ON countries TO service_role;

DROP POLICY IF EXISTS "public_read_countries" ON countries;
CREATE POLICY "public_read_countries" ON countries FOR SELECT
TO anon, authenticated USING (true);

-- ============================================================
-- CITIES
-- ============================================================
CREATE TABLE IF NOT EXISTS cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE cities ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON cities TO anon, authenticated;
GRANT ALL ON cities TO service_role;

DROP POLICY IF EXISTS "public_read_cities" ON cities;
CREATE POLICY "public_read_cities" ON cities FOR SELECT
TO anon, authenticated USING (true);

-- ============================================================
-- VISA CATEGORIES
-- ============================================================
CREATE TABLE IF NOT EXISTS visa_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  name_ar text NOT NULL DEFAULT '',
  name_fr text NOT NULL DEFAULT '',
  description text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE visa_categories ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON visa_categories TO anon, authenticated;
GRANT ALL ON visa_categories TO service_role;

DROP POLICY IF EXISTS "public_read_visa_categories" ON visa_categories;
CREATE POLICY "public_read_visa_categories" ON visa_categories FOR SELECT
TO anon, authenticated USING (true);

-- ============================================================
-- APPOINTMENT STATUSES
-- ============================================================
CREATE TABLE IF NOT EXISTS appointment_statuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES visa_categories(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'checking'
    CHECK (status IN ('available', 'not_available', 'checking')),
  last_checked_at timestamptz,
  next_check_at timestamptz,
  notes text DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, city_id, category_id)
);

ALTER TABLE appointment_statuses ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON appointment_statuses TO anon, authenticated;
GRANT ALL ON appointment_statuses TO service_role;

DROP POLICY IF EXISTS "public_read_appointment_statuses" ON appointment_statuses;
CREATE POLICY "public_read_appointment_statuses" ON appointment_statuses FOR SELECT
TO anon, authenticated USING (true);

-- ============================================================
-- STATUS HISTORY
-- ============================================================
CREATE TABLE IF NOT EXISTS status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_status_id uuid NOT NULL REFERENCES appointment_statuses(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'checking'
    CHECK (status IN ('available', 'not_available', 'checking')),
  checked_at timestamptz NOT NULL DEFAULT now(),
  screenshot_url text,
  notes text
);

ALTER TABLE status_history ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON status_history TO anon, authenticated;
GRANT ALL ON status_history TO service_role;

DROP POLICY IF EXISTS "public_read_status_history" ON status_history;
CREATE POLICY "public_read_status_history" ON status_history FOR SELECT
TO anon, authenticated USING (true);

-- ============================================================
-- PROFILES
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text DEFAULT '',
  phone text DEFAULT '',
  telegram_chat_id text DEFAULT '',
  preferred_language text NOT NULL DEFAULT 'fr' CHECK (preferred_language IN ('fr', 'ar')),
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON profiles TO authenticated;
GRANT SELECT, UPDATE, INSERT ON profiles TO service_role;

DROP POLICY IF EXISTS "users_read_own_profile" ON profiles;
CREATE POLICY "users_read_own_profile" ON profiles FOR SELECT
TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "users_update_own_profile" ON profiles;
CREATE POLICY "users_update_own_profile" ON profiles FOR UPDATE
TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ============================================================
-- USER SUBSCRIPTIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS user_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  country_id uuid NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES visa_categories(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  notify_telegram boolean NOT NULL DEFAULT false,
  notify_sms boolean NOT NULL DEFAULT false,
  notify_email boolean NOT NULL DEFAULT true,
  notify_push boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON user_subscriptions TO authenticated;
GRANT ALL ON user_subscriptions TO service_role;

DROP POLICY IF EXISTS "users_read_own_subscriptions" ON user_subscriptions;
CREATE POLICY "users_read_own_subscriptions" ON user_subscriptions FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_insert_own_subscriptions" ON user_subscriptions;
CREATE POLICY "users_insert_own_subscriptions" ON user_subscriptions FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_update_own_subscriptions" ON user_subscriptions;
CREATE POLICY "users_update_own_subscriptions" ON user_subscriptions FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_delete_own_subscriptions" ON user_subscriptions;
CREATE POLICY "users_delete_own_subscriptions" ON user_subscriptions FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- ============================================================
-- ALERT HISTORY
-- ============================================================
CREATE TABLE IF NOT EXISTS alert_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES user_subscriptions(id) ON DELETE SET NULL,
  appointment_status_id uuid REFERENCES appointment_statuses(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'available',
  channels text[] NOT NULL DEFAULT '{}',
  sent_at timestamptz NOT NULL DEFAULT now(),
  success boolean NOT NULL DEFAULT true
);

ALTER TABLE alert_history ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON alert_history TO authenticated;
GRANT ALL ON alert_history TO service_role;

DROP POLICY IF EXISTS "users_read_own_alerts" ON alert_history;
CREATE POLICY "users_read_own_alerts" ON alert_history FOR SELECT
TO authenticated USING (auth.uid() = user_id);

-- ============================================================
-- NOTIFICATION SETTINGS (global, admin-managed)
-- ============================================================
CREATE TABLE IF NOT EXISTS notification_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_bot_token text DEFAULT '',
  sms_provider text DEFAULT '',
  email_from text DEFAULT '',
  push_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON notification_settings TO anon, authenticated;
GRANT ALL ON notification_settings TO service_role;

DROP POLICY IF EXISTS "public_read_notification_settings" ON notification_settings;
CREATE POLICY "public_read_notification_settings" ON notification_settings FOR SELECT
TO anon, authenticated USING (true);

-- ============================================================
-- ACTIVITY LOG
-- ============================================================
CREATE TABLE IF NOT EXISTS activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text,
  entity_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON activity_log TO authenticated;
GRANT ALL ON activity_log TO service_role;

DROP POLICY IF EXISTS "users_read_activity_log" ON activity_log;
CREATE POLICY "users_read_activity_log" ON activity_log FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_insert_activity_log" ON activity_log;
CREATE POLICY "users_insert_activity_log" ON activity_log FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_cities_country ON cities(country_id);
CREATE INDEX IF NOT EXISTS idx_appointment_country_city ON appointment_statuses(country_id, city_id);
CREATE INDEX IF NOT EXISTS idx_appointment_category ON appointment_statuses(category_id);
CREATE INDEX IF NOT EXISTS idx_status_history_status ON status_history(appointment_status_id);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user ON user_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_alert_history_user ON alert_history(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_user ON activity_log(user_id);

-- ============================================================
-- SEED DATA
-- ============================================================

-- Countries
INSERT INTO countries (name, code, flag_emoji) VALUES
  ('France', 'FR', '🇫🇷'),
  ('Germany', 'DE', '🇩🇪')
ON CONFLICT (code) DO NOTHING;

-- Cities
INSERT INTO cities (country_id, name) VALUES
  ((SELECT id FROM countries WHERE code = 'FR'), 'Tunis'),
  ((SELECT id FROM countries WHERE code = 'FR'), 'Sfax'),
  ((SELECT id FROM countries WHERE code = 'DE'), 'Tunis')
ON CONFLICT DO NOTHING;

-- Visa Categories
INSERT INTO visa_categories (name, name_ar, name_fr, description) VALUES
  ('Tourism / Private Visit', 'سياحة / زيارة خاصة', 'Tourisme / Visite privée', 'Short-stay visa for tourism or private visits'),
  ('Family Visit', 'زيارة عائلية', 'Visite familiale', 'Visa for visiting family members'),
  ('Business', 'أعمال', 'Affaires', 'Visa for business trips and professional meetings'),
  ('Study', 'دراسة', 'Études', 'Visa for academic studies and research'),
  ('Work', 'عمل', 'Travail', 'Visa for employment purposes'),
  ('Transit', 'عبور', 'Transit', 'Short transit visa'),
  ('Medical', 'علاجي', 'Médical', 'Visa for medical treatment')
ON CONFLICT (name) DO NOTHING;

-- Appointment statuses (all start as "checking" — no fake availability data)
INSERT INTO appointment_statuses (country_id, city_id, category_id, status, last_checked_at, notes)
SELECT c.id, ci.id, vc.id, 'checking', now(), 'Pending first authorized monitoring check'
FROM countries c
CROSS JOIN cities ci
CROSS JOIN visa_categories vc
WHERE (ci.country_id = c.id)
ON CONFLICT (country_id, city_id, category_id) DO NOTHING;

-- Initial notification settings
INSERT INTO notification_settings (push_enabled)
SELECT true
WHERE NOT EXISTS (SELECT 1 FROM notification_settings);
