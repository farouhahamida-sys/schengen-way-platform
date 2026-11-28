/*
# Expand Monitoring Jobs to Tunisia + Germany Full Configuration

## Purpose
Replaces the 4 existing bot-managed monitoring jobs (France/Tunis only, 4 categories)
with 14 bot-managed jobs covering the full required configuration:

### Tunisia (represented as "France" country in the schema — the existing app
### maps TLScontact Tunisia visa centers to the France country record):
- **Cities**: Tunis, Sfax (both monitored for every Tunisia category)
- **Categories** (6):
  1. Tourisme – Primo
  2. Tourisme – Visé
  3. Visite familiale – Primo
  4. Visite familiale – Visé
  5. Regroupement familial
  6. Embauche et Détachement salarié
- **Jobs**: 6 categories × 2 cities = **12 jobs**

### Germany:
- **City**: Berlin (NEW — added in this migration). Germany must NOT use Tunis or Sfax.
- **Categories** (2):
  1. Visa touristique (Tourist Visa)
  2. Regroupement familial (Family Reunification)
- **Jobs**: 2 categories × 1 city = **2 jobs**

## Changes

### 1. New City
- Add `Berlin` city for the Germany country record.

### 2. Monitoring Jobs
- DELETE the 4 old bot-managed jobs (their monitoring_runs cascade-delete via FK).
- INSERT 14 new bot-managed jobs with explicit hex UUIDs for stability.
- All set to status='running', bot_managed=true, check_interval_seconds=300.

### 3. Appointment Statuses
- INSERT appointment_statuses rows for any new country/city/category combinations
  that don't already exist. Existing rows are preserved.

### 4. Bot State
- Reset total_checks and total_appointments_found to 0 for a clean start.
- Keep status='running'.

## Security
- No RLS policy changes — monitoring_jobs already has appropriate policies.
- No new tables — only data changes.
*/

-- ============================================================
-- 1. Add Berlin city for Germany
-- ============================================================
INSERT INTO cities (id, country_id, name)
SELECT 'e1b2c3d4-0001-0001-0001-000000000001', c.id, 'Berlin'
FROM countries c
WHERE c.code = 'DE'
  AND NOT EXISTS (SELECT 1 FROM cities ci WHERE ci.country_id = c.id AND ci.name = 'Berlin');

-- ============================================================
-- 2. Replace old bot-managed monitoring jobs
-- ============================================================
DELETE FROM monitoring_jobs WHERE bot_managed = true;

-- Use a DO block to insert all 14 jobs with proper UUID generation
-- based on country/city/category lookups
DO $$
DECLARE
  v_fr_id uuid;
  v_de_id uuid;
  v_tunis_id uuid;
  v_sfax_id uuid;
  v_berlin_id uuid;
BEGIN
  SELECT id INTO v_fr_id FROM countries WHERE code = 'FR';
  SELECT id INTO v_de_id FROM countries WHERE code = 'DE';
  SELECT id INTO v_tunis_id FROM cities WHERE country_id = v_fr_id AND name = 'Tunis';
  SELECT id INTO v_sfax_id FROM cities WHERE country_id = v_fr_id AND name = 'Sfax';
  SELECT id INTO v_berlin_id FROM cities WHERE country_id = v_de_id AND name = 'Berlin';

  -- Tunisia x Tunis (6 categories)
  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e0001-0000-0000-0000-000000000001', 'running', true, 300, v_fr_id, v_tunis_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Tourisme – Primo'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e0002-0000-0000-0000-000000000002', 'running', true, 300, v_fr_id, v_tunis_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Tourisme – Visé'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e0003-0000-0000-0000-000000000003', 'running', true, 300, v_fr_id, v_tunis_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Visite familiale – Primo'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e0004-0000-0000-0000-000000000004', 'running', true, 300, v_fr_id, v_tunis_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Visite familiale – Visé'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e0005-0000-0000-0000-000000000005', 'running', true, 300, v_fr_id, v_tunis_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Regroupement familial' AND vc.parent_id IS NULL
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e0006-0000-0000-0000-000000000006', 'running', true, 300, v_fr_id, v_tunis_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Embauche et Détachement salarié'
  ON CONFLICT (id) DO NOTHING;

  -- Tunisia x Sfax (6 categories)
  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e0007-0000-0000-0000-000000000007', 'running', true, 300, v_fr_id, v_sfax_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Tourisme – Primo'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e0008-0000-0000-0000-000000000008', 'running', true, 300, v_fr_id, v_sfax_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Tourisme – Visé'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e0009-0000-0000-0000-000000000009', 'running', true, 300, v_fr_id, v_sfax_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Visite familiale – Primo'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e000a-0000-0000-0000-00000000000a', 'running', true, 300, v_fr_id, v_sfax_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Visite familiale – Visé'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e000b-0000-0000-0000-00000000000b', 'running', true, 300, v_fr_id, v_sfax_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Regroupement familial' AND vc.parent_id IS NULL
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e000c-0000-0000-0000-00000000000c', 'running', true, 300, v_fr_id, v_sfax_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_fr_id AND vc.name_fr = 'Embauche et Détachement salarié'
  ON CONFLICT (id) DO NOTHING;

  -- Germany x Berlin (2 categories)
  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e000d-0000-0000-0000-00000000000d', 'running', true, 300, v_de_id, v_berlin_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_de_id AND vc.name_fr = 'Visa touristique'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO monitoring_jobs (id, status, bot_managed, check_interval_seconds, target_country_id, target_city_id, target_category_id, next_run_at)
  SELECT 'a01e000e-0000-0000-0000-00000000000e', 'running', true, 300, v_de_id, v_berlin_id, vc.id, now()
  FROM visa_categories vc WHERE vc.country_id = v_de_id AND vc.name_fr = 'Regroupement familial'
  ON CONFLICT (id) DO NOTHING;
END $$;

-- ============================================================
-- 3. Add missing appointment_statuses for new combinations
-- ============================================================

-- Tunisia x Sfax x (all 6 categories)
INSERT INTO appointment_statuses (country_id, city_id, category_id, status, last_checked_at)
SELECT co.id, sf.id, vc.id, 'checking', now()
FROM countries co, cities sf, visa_categories vc
WHERE co.code = 'FR' AND sf.country_id = co.id AND sf.name = 'Sfax'
  AND vc.country_id = co.id
  AND vc.name_fr IN ('Tourisme – Primo', 'Tourisme – Visé', 'Visite familiale – Primo', 'Visite familiale – Visé', 'Regroupement familial', 'Embauche et Détachement salarié')
  AND NOT EXISTS (
    SELECT 1 FROM appointment_statuses ast
    WHERE ast.country_id = co.id AND ast.city_id = sf.id AND ast.category_id = vc.id
  );

-- Tunisia x Tunis x (Tourisme Primo, Tourisme Vise — may not have appointment_statuses yet)
INSERT INTO appointment_statuses (country_id, city_id, category_id, status, last_checked_at)
SELECT co.id, tn.id, vc.id, 'checking', now()
FROM countries co, cities tn, visa_categories vc
WHERE co.code = 'FR' AND tn.country_id = co.id AND tn.name = 'Tunis'
  AND vc.country_id = co.id
  AND vc.name_fr IN ('Tourisme – Primo', 'Tourisme – Visé')
  AND NOT EXISTS (
    SELECT 1 FROM appointment_statuses ast
    WHERE ast.country_id = co.id AND ast.city_id = tn.id AND ast.category_id = vc.id
  );

-- Germany x Berlin x (2 categories)
INSERT INTO appointment_statuses (country_id, city_id, category_id, status, last_checked_at)
SELECT co.id, bl.id, vc.id, 'checking', now()
FROM countries co, cities bl, visa_categories vc
WHERE co.code = 'DE' AND bl.country_id = co.id AND bl.name = 'Berlin'
  AND vc.country_id = co.id
  AND vc.name_fr IN ('Visa touristique', 'Regroupement familial')
  AND NOT EXISTS (
    SELECT 1 FROM appointment_statuses ast
    WHERE ast.country_id = co.id AND ast.city_id = bl.id AND ast.category_id = vc.id
  );

-- ============================================================
-- 4. Reset bot state counters
-- ============================================================
UPDATE monitoring_bot_state
SET total_checks = 0,
    total_appointments_found = 0,
    next_check_at = now(),
    updated_at = now()
WHERE id = (SELECT id FROM monitoring_bot_state LIMIT 1);
