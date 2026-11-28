/*
# Auto-create profile on signup + admin check function

## Functions

1. **handle_new_user()** — Trigger function that auto-creates a profile row
   when a new auth.users record is inserted. Copies full_name from user_metadata
   if present. SECURITY DEFINER so it can write to profiles regardless of caller.

2. **is_current_user_admin()** — Helper that checks if the current authenticated
   user has is_admin = true in profiles. Used by frontend to gate admin routes.

## Security
- handle_new_user is SECURITY DEFINER, owned by postgres, revoked from PUBLIC/anon,
  granted to authenticated (called via trigger on auth.users which runs as owner).
- is_current_user_admin is callable by authenticated users.
*/

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;

-- Trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Check if current user is admin
CREATE OR REPLACE FUNCTION public.is_current_user_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM public.profiles WHERE id = auth.uid()),
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_current_user_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_user_admin() TO authenticated;
