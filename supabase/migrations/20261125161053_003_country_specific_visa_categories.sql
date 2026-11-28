/*
# Country-specific visa categories with hierarchy

## Overview
Restructures visa_categories from a flat, country-independent list into a
country-scoped two-level hierarchy so that France and Germany each display
only their own visa categories. Each country gets its own set of parent
categories (e.g. "Visa touristique") and child sub-categories
(e.g. "Visite privee - Primo").

## Changes

### 1. visa_categories - new columns
- country_id (uuid, nullable, FK -> countries) - scopes a category to a
  single country. NULL means shared (kept for backwards compatibility).
- parent_id (uuid, nullable, FK -> visa_categories) - self-reference for the
  two-level hierarchy. Parent rows have parent_id = NULL; child rows point
  at their parent.
- sort_order (int, default 0) - manual ordering for display.

The existing UNIQUE(name) is replaced with UNIQUE(country_id, parent_id, name).

### 2. Seed - France (FR) hierarchy
  A. Visa touristique -> Visite privee - Primo, Visite privee - Vise
  B. Visite familiale -> Visite familiale - Primo, Visite familiale - Vise
  C. Regroupement familial (no children)
  D. Visa de travail -> Embauche et Detachement salaries (single child)

### 3. Seed - Germany (DE) flat categories
  - Visa touristique
  - Regroupement familial

### 4. appointment_statuses cleanup
Old statuses referencing the old flat categories are deleted and new rows
generated for every (country, city, leaf-category) combination with
status = checking.

### 5. Old categories
Old flat categories are deactivated (is_active = false) to preserve
referential integrity with historical subscriptions/alerts.

### Security
No new tables. visa_categories already has RLS with public SELECT policy.
No policy changes required.
*/

-- ============================================================
-- 1. Add new columns to visa_categories
-- ============================================================
ALTER TABLE visa_categories
  ADD COLUMN IF NOT EXISTS country_id uuid REFERENCES countries(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES visa_categories(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS sort_order int NOT NULL DEFAULT 0;

ALTER TABLE visa_categories DROP CONSTRAINT IF EXISTS visa_categories_name_key;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'visa_categories_country_parent_name_key'
  ) THEN
    ALTER TABLE visa_categories
      ADD CONSTRAINT visa_categories_country_parent_name_key
      UNIQUE (country_id, parent_id, name);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_visa_categories_country ON visa_categories(country_id);
CREATE INDEX IF NOT EXISTS idx_visa_categories_parent ON visa_categories(parent_id);

-- ============================================================
-- 2. Deactivate old flat categories
-- ============================================================
UPDATE visa_categories
SET is_active = false
WHERE country_id IS NULL AND parent_id IS NULL;

-- ============================================================
-- 3. Seed France categories (hierarchical)
-- ============================================================
-- Parent A: Visa touristique
INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Visa touristique', 'تأشيرة سياحية', 'Visa touristique',
       'Visa de court sejour pour tourisme ou visite privee',
       c.id, NULL, 1, true
FROM countries c WHERE c.code = 'FR'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

-- Children of Visa touristique
INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Visite privée – Primo', 'زيارة خاصة - أولى', 'Visite privée – Primo',
       'Premiere demande de visa de visite privee',
       c.id, vc.id, 1, true
FROM countries c
JOIN visa_categories vc ON vc.country_id = c.id AND vc.parent_id IS NULL AND vc.name = 'Visa touristique'
WHERE c.code = 'FR'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Visite privée – Visé', 'زيارة خاصة - ممنوحة', 'Visite privée – Visé',
       'Renouvellement de visa de visite privee',
       c.id, vc.id, 2, true
FROM countries c
JOIN visa_categories vc ON vc.country_id = c.id AND vc.parent_id IS NULL AND vc.name = 'Visa touristique'
WHERE c.code = 'FR'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

-- Parent B: Visite familiale
INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Visite familiale', 'زيارة عائلية', 'Visite familiale',
       'Visa pour rendre visite a des membres de la famille',
       c.id, NULL, 2, true
FROM countries c WHERE c.code = 'FR'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

-- Children of Visite familiale
INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Visite familiale – Primo', 'زيارة عائلية - أولى', 'Visite familiale – Primo',
       'Premiere demande de visa de visite familiale',
       c.id, vc.id, 1, true
FROM countries c
JOIN visa_categories vc ON vc.country_id = c.id AND vc.parent_id IS NULL AND vc.name = 'Visite familiale'
WHERE c.code = 'FR'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Visite familiale – Visé', 'زيارة عائلية - ممنوحة', 'Visite familiale – Visé',
       'Renouvellement de visa de visite familiale',
       c.id, vc.id, 2, true
FROM countries c
JOIN visa_categories vc ON vc.country_id = c.id AND vc.parent_id IS NULL AND vc.name = 'Visite familiale'
WHERE c.code = 'FR'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

-- Parent C: Regroupement familial (no children)
INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Regroupement familial', 'لم شمل عائلي', 'Regroupement familial',
       'Visa pour le regroupement familial',
       c.id, NULL, 3, true
FROM countries c WHERE c.code = 'FR'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

-- Parent D: Visa de travail
INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Visa de travail', 'تأشيرة عمل', 'Visa de travail',
       'Visa pour l emploi et le detachement de salaries',
       c.id, NULL, 4, true
FROM countries c WHERE c.code = 'FR'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

-- Single child of Visa de travail (NOT split)
INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Embauche et Détachement salarié', 'توظيف وإنتقال العمال', 'Embauche et Détachement salarié',
       'Embauche et detachement de salaries (categorie unique)',
       c.id, vc.id, 1, true
FROM countries c
JOIN visa_categories vc ON vc.country_id = c.id AND vc.parent_id IS NULL AND vc.name = 'Visa de travail'
WHERE c.code = 'FR'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

-- ============================================================
-- 4. Seed Germany categories (flat, no hierarchy)
-- ============================================================
INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Visa touristique', 'تأشيرة سياحية', 'Visa touristique',
       'Visa de court sejour pour tourisme',
       c.id, NULL, 1, true
FROM countries c WHERE c.code = 'DE'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

INSERT INTO visa_categories (name, name_ar, name_fr, description, country_id, parent_id, sort_order, is_active)
SELECT 'Regroupement familial', 'لم شمل عائلي', 'Regroupement familial',
       'Visa pour le regroupement familial',
       c.id, NULL, 2, true
FROM countries c WHERE c.code = 'DE'
ON CONFLICT (country_id, parent_id, name) DO NOTHING;

-- ============================================================
-- 5. Rebuild appointment_statuses
-- ============================================================
-- Delete statuses that referenced the old flat (now inactive) categories.
DELETE FROM appointment_statuses
WHERE category_id IN (SELECT id FROM visa_categories WHERE country_id IS NULL);

-- Generate monitoring rows for every (country, city, leaf category) where
-- the city belongs to the same country as the category.
INSERT INTO appointment_statuses (country_id, city_id, category_id, status, last_checked_at, notes)
SELECT c.id, ci.id, vc.id, 'checking', now(), 'Pending first authorized monitoring check'
FROM countries c
JOIN cities ci ON ci.country_id = c.id AND ci.is_active = true
JOIN visa_categories vc ON vc.country_id = c.id AND vc.is_active = true
WHERE NOT EXISTS (
  SELECT 1 FROM visa_categories child WHERE child.parent_id = vc.id
)
ON CONFLICT (country_id, city_id, category_id) DO NOTHING;
