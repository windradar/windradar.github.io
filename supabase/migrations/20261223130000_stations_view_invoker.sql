-- stations_public ran with its owner's rights (Supabase "Security Definer View").
-- It now runs as the caller: visitors read the safe columns of active stations
-- and nothing else, so the MAC stays private without bypassing RLS.
BEGIN;

REVOKE ALL ON public.stations FROM anon, authenticated;
GRANT SELECT (id, name, lat, lon, is_active, radius_km, is_featured, sea_bearing)
  ON public.stations TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can read active stations" ON public.stations;
CREATE POLICY "Anyone can read active stations" ON public.stations
  FOR SELECT USING (is_active);

ALTER VIEW public.stations_public SET (security_invoker = true);

COMMIT;
