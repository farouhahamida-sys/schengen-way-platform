/*
# Promote first user to admin + add admin-read-all-profiles policy

## Changes

1. Data update
- Sets `is_admin = true` for the existing user "tunisie visa alert" so they can
  access the Admin dashboard, Telegram settings, and appointment management.

2. Security changes (RLS)
- Adds a SELECT policy `admin_read_all_profiles` on `profiles` so admin users
  can view all user profiles in the Admin dashboard's Users tab.
- The existing `users_read_own_profile` policy remains, so non-admin users
  continue to see only their own profile.
- Adds an UPDATE policy `admin_update_profiles` so admins can toggle the
  `is_admin` flag on other users from the admin panel if needed.
*/

UPDATE profiles
SET is_admin = true, updated_at = now()
WHERE full_name = 'tunisie visa alert';

-- Admin can read all profiles
DROP POLICY IF EXISTS "admin_read_all_profiles" ON profiles;
CREATE POLICY "admin_read_all_profiles"
ON profiles FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.is_admin = true
  )
);

-- Admin can update profiles (e.g. toggle admin flag)
DROP POLICY IF EXISTS "admin_update_profiles" ON profiles;
CREATE POLICY "admin_update_profiles"
ON profiles FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.is_admin = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.is_admin = true
  )
);
