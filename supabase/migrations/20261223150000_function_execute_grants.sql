-- SECURITY DEFINER functions are executable by everyone by default (Supabase advisor).

-- Account deletion is called by the app, only with a session
REVOKE EXECUTE ON FUNCTION public.delete_own_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;

-- Signup trigger: a trigger does not need EXECUTE to run, and nobody calls it
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Not used by the app nor by any policy; it told anyone whether a user is admin
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
