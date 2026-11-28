/*
# Fix Germany Monitoring Jobs — Use Tunis Instead of Berlin

## Purpose
Research confirms that TLScontact processes Germany visa applications from Tunisia
through its Tunis center only (VAC code: tnTUN2de). There is no TLScontact center
in Berlin for Tunisia-based Germany visa applicants — Berlin was a placeholder.

## Changes
1. Update the 2 Germany bot-managed monitoring jobs to target Tunis (under Germany country)
   instead of Berlin.
2. Remove the Berlin city entry since it is not a real TLScontact center.
3. Add appointment_statuses for Germany x Tunis x the 2 categories (if not already present
   — they already exist from initial seed, so ON CONFLICT DO NOTHING).

## Security
- No RLS changes, no new tables.
*/

-- Update Germany jobs to use Tunis (under Germany country) instead of Berlin
UPDATE monitoring_jobs
SET target_city_id = (SELECT id FROM cities WHERE country_id = (SELECT id FROM countries WHERE code = 'DE') AND name = 'Tunis')
WHERE bot_managed = true
  AND target_country_id = (SELECT id FROM countries WHERE code = 'DE');

-- Remove Berlin city since it is not a real TLScontact center
DELETE FROM appointment_statuses
WHERE city_id = (SELECT id FROM cities WHERE name = 'Berlin' AND country_id = (SELECT id FROM countries WHERE code = 'DE'));
DELETE FROM cities
WHERE name = 'Berlin' AND country_id = (SELECT id FROM countries WHERE code = 'DE');
