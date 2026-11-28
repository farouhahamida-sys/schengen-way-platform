/*
# Add Tourisme Primo and Tourisme Visé visa categories for France

## Purpose
The user requested 4 specific visa categories for the dashboard:
1. Tourisme primo
2. Tourisme visé
3. Visite familiale primo  (already exists)
4. Visite familiale visé   (already exists)

"Visite familiale – Primo" and "Visite familiale – Visé" already exist as children
of "Visite familiale" for France. We need to add "Tourisme – Primo" and "Tourisme – Visé"
as children of the existing "Visa touristique" parent for France.

## Changes
- Insert 2 new visa_categories rows as children of the existing France "Visa touristique" parent.
- These are idempotent: only inserted if a category with the same name_fr + parent doesn't already exist.

## Security
- No RLS changes needed (visa_categories already has public read policies).
*/

DO $$
DECLARE
  france_id uuid;
  tourisme_parent_id uuid;
BEGIN
  SELECT id INTO france_id FROM countries WHERE code = 'FR' LIMIT 1;
  SELECT id INTO tourisme_parent_id FROM visa_categories
    WHERE country_id = france_id AND name_fr = 'Visa touristique' AND parent_id IS NULL
    LIMIT 1;

  IF france_id IS NOT NULL AND tourisme_parent_id IS NOT NULL THEN
    -- Tourisme – Primo
    IF NOT EXISTS (
      SELECT 1 FROM visa_categories
      WHERE country_id = france_id AND parent_id = tourisme_parent_id AND name_fr = 'Tourisme – Primo'
    ) THEN
      INSERT INTO visa_categories (name, name_fr, name_ar, description, country_id, parent_id, is_active, sort_order)
      VALUES (
        'Tourisme – Primo',
        'Tourisme – Primo',
        'سياحة - أولى',
        'Visa tourisme première demande',
        france_id,
        tourisme_parent_id,
        true,
        1
      );
    END IF;

    -- Tourisme – Visé
    IF NOT EXISTS (
      SELECT 1 FROM visa_categories
      WHERE country_id = france_id AND parent_id = tourisme_parent_id AND name_fr = 'Tourisme – Visé'
    ) THEN
      INSERT INTO visa_categories (name, name_fr, name_ar, description, country_id, parent_id, is_active, sort_order)
      VALUES (
        'Tourisme – Visé',
        'Tourisme – Visé',
        'سياحة - ممنوحة',
        'Visa tourisme demande avec visa antérieur',
        france_id,
        tourisme_parent_id,
        true,
        2
      );
    END IF;
  END IF;
END $$;
