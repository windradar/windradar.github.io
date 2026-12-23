-- Run after publishing the web app (it needs signed photo URLs) and after
-- deploying ecowitt-sync (the previous version keeps storing the raw payload).

-- The view runs with its owner's rights and Supabase grants every privilege on
-- new objects by default: without this, anyone could write to stations through it.
REVOKE ALL ON public.stations_public FROM anon, authenticated;
GRANT SELECT ON public.stations_public TO anon, authenticated;

-- The raw Ecowitt payload was readable by anyone (indoor temperature and
-- humidity included) and was most of the table size.
UPDATE public.station_readings SET raw = NULL WHERE raw IS NOT NULL;

-- A public bucket serves any photo to whoever has its link
UPDATE storage.buckets SET public = false WHERE id = 'material-photos';
