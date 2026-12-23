-- Run before publishing the web app and before deploying send-forecast-email:
-- both read these columns.

-- IANA timezone of the email spot, so the send hours are the spot's local time
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_notif_tz TEXT
  CHECK (email_notif_tz IS NULL OR length(email_notif_tz) <= 64);

-- Directions highlighted in the email, same 16 sectors as whatsapp_alert_dirs.
-- NULL or empty = any direction.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_notif_dirs SMALLINT[]
  CHECK (
    email_notif_dirs IS NULL
    OR (
      email_notif_dirs <@ ARRAY[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]::SMALLINT[]
      AND cardinality(email_notif_dirs) <= 16
    )
  );
