// Supabase Edge Function — send-forecast-email
// Schedule: every hour at :00. Send hours are the spot's local time.
// Requires env vars: BREVO_API_KEY, FROM_EMAIL, FROM_NAME, CRON_SECRET
// Auto-injected by Supabase: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
//
// TEST MODE: call via fetch with user JWT Authorization header —
// sends immediately to that user only, ignoring time schedule.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const BREVO_API_KEY    = Deno.env.get('BREVO_API_KEY')!;
const FROM_EMAIL       = Deno.env.get('FROM_EMAIL') ?? 'noreply@windflowradar.com';
const FROM_NAME        = Deno.env.get('FROM_NAME')  ?? 'WindFlowRadar';
const SUPABASE_URL     = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': 'https://windradar.github.io',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// ─── helpers ────────────────────────────────────────────────────────────────

function kmhToKn(kmh: number) { return kmh / 1.852; }

// Same rule as the app: wind at 100 m, or at 10 m for the hours with no 100 m value
interface WindHourly {
  wind_speed_10m: (number | null)[];
  wind_direction_10m: (number | null)[];
  wind_speed_100m?: (number | null)[];
  wind_direction_100m?: (number | null)[];
}

function preferWind100(h: WindHourly | undefined): void {
  const s100 = h?.wind_speed_100m;
  if (!Array.isArray(s100)) return;
  for (let i = 0; i < s100.length; i++) {
    if (s100[i] == null) continue;
    h.wind_speed_10m[i] = s100[i];
    if (h.wind_direction_100m?.[i] != null) h.wind_direction_10m[i] = h.wind_direction_100m[i];
  }
}

function wmoEmoji(code: number) {
  if (code === 0) return '☀️';
  if (code <= 2)  return '🌤️';
  if (code === 3) return '☁️';
  if (code <= 48) return '🌫️';
  if (code <= 55) return '🌦️';
  if (code <= 65) return '🌧️';
  if (code <= 75) return '🌨️';
  if (code <= 82) return '🌧️';
  if (code <= 99) return '⛈️';
  return '☁️';
}

const CARD16 = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
function windDir(deg: number) {
  return CARD16[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
}

// Sector 0-15 (0 = N) of a direction the wind blows FROM; empty/null list = any
function directionAllowed(deg: number, dirs: number[] | null): boolean {
  if (!dirs || dirs.length === 0) return true;
  const sector = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return dirs.includes(sector);
}

const TEST_COOLDOWN_SECONDS = 300;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

// null when the timezone is missing or not a valid IANA name
function localHourIn(tz: string | null, now: Date): string | null {
  if (!tz) return null;
  try {
    const h = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(now);
    return `${h.padStart(2, '0')}:00`;
  } catch {
    return null;
  }
}

function dateLabelIn(tz: string, date: Date): string {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: tz,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

// ─── email HTML builder ──────────────────────────────────────────────────────

interface ProfileRow {
  email_notif_location:   string;
  email_notif_lat:        number;
  email_notif_lon:        number;
  email_notif_range_from: string;
  email_notif_range_to:   string;
  email_notif_min_wind:   number;
  email_notif_dirs:       number[] | null;
}

interface ScheduledProfile extends ProfileRow {
  user_id:            string;
  email_notif_time1:  string;
  email_notif_time2:  string | null;
  email_notif_tz:     string | null;
}

interface WxHourly {
  time:               string[];
  wind_speed_10m:     number[];
  wind_gusts_10m:     number[];
  wind_direction_10m: number[];
  weathercode:        number[];
}

function buildHtml(profile: ProfileRow, hourly: WxHourly, dateLabel: string): string {
  const { email_notif_range_from: from, email_notif_range_to: to } = profile;
  const threshold = Number(profile.email_notif_min_wind) || 0;
  const location  = escapeHtml(profile.email_notif_location ?? '');

  const rows = hourly.time
    .map((t, i) => ({ hour: t.slice(11, 16), i }))
    .filter(({ hour }) => hour >= from && hour <= to)
    .map(({ hour, i }) => {
      const ws  = Math.round(kmhToKn(hourly.wind_speed_10m[i] ?? 0));
      const wg  = Math.round(kmhToKn(hourly.wind_gusts_10m[i] ?? 0));
      const wd  = windDir(hourly.wind_direction_10m[i] ?? 0);
      const wc  = hourly.weathercode[i] ?? 0;
      const hot = ws >= threshold && directionAllowed(hourly.wind_direction_10m[i] ?? 0, profile.email_notif_dirs);
      const bg  = hot ? '#d1fae5' : '#f9fafb';
      const fw  = hot ? '700' : '400';
      return `
        <tr style="background:${bg}">
          <td style="padding:6px 10px;font-weight:700;color:#374151">${hour}</td>
          <td style="padding:6px 10px;text-align:center">${wmoEmoji(wc)}</td>
          <td style="padding:6px 10px;font-weight:${fw};color:${hot ? '#065f46' : '#374151'}">${ws} kn</td>
          <td style="padding:6px 10px;color:#6b7280">${wg} kn</td>
          <td style="padding:6px 10px;color:#374151">${wd}</td>
        </tr>`;
    }).join('');

  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:system-ui,-apple-system,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:32px auto">
    <tr>
      <td style="background:#0f172a;padding:20px 24px;border-radius:12px 12px 0 0">
        <p style="margin:0;color:#38bdf8;font-size:18px;font-weight:700">💨 WindFlowRadar</p>
        <p style="margin:4px 0 0;color:#94a3b8;font-size:13px">Previsión de viento · ${location}</p>
      </td>
    </tr>
    <tr>
      <td style="background:#ffffff;padding:16px 24px">
        <p style="margin:0 0 12px;color:#374151;font-size:13px">
          📅 <strong>${dateLabel}</strong>
        </p>
        <p style="margin:0 0 16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:10px 14px;font-size:12px;color:#1e40af">
          Umbral configurado: <strong>${threshold} kn</strong> · Rango horario: ${from} – ${to}<br>
          Las filas en verde indican viento igual o superior al umbral${profile.email_notif_dirs?.length ? ` y de dirección ${profile.email_notif_dirs.map(s => CARD16[s]).join(', ')}` : ''}.
        </p>
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb">
          <thead>
            <tr style="background:#f1f5f9">
              <th style="padding:8px 10px;text-align:left;font-size:11px;color:#6b7280;text-transform:uppercase">Hora</th>
              <th style="padding:8px 10px;text-align:center;font-size:11px;color:#6b7280;text-transform:uppercase">Cielo</th>
              <th style="padding:8px 10px;text-align:left;font-size:11px;color:#6b7280;text-transform:uppercase">Viento</th>
              <th style="padding:8px 10px;text-align:left;font-size:11px;color:#6b7280;text-transform:uppercase">Ráfaga</th>
              <th style="padding:8px 10px;text-align:left;font-size:11px;color:#6b7280;text-transform:uppercase">Dir.</th>
            </tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="5" style="padding:16px;text-align:center;color:#9ca3af;font-size:13px">Sin datos para el rango horario</td></tr>'}</tbody>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background:#f8fafc;padding:12px 24px;border-top:1px solid #e5e7eb;border-radius:0 0 12px 12px">
        <p style="margin:0;font-size:11px;color:#94a3b8;text-align:center">
          <a href="https://windradar.github.io" style="color:#38bdf8;text-decoration:none">windradar.github.io</a>
          · Datos: Open-Meteo · Para dejar de recibir emails, desactiva las notificaciones en Configuración.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ─── main handler ────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const cronSecret = Deno.env.get('CRON_SECRET');
  const auth = req.headers.get('Authorization') ?? '';

  // Determine call mode: cron (all users + time check) or test (single user, immediate)
  let testUserId: string | null = null;

  if (cronSecret && auth === `Bearer ${cronSecret}`) {
    // Authorized cron call — process all users
  } else {
    const anonClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!);
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const { data: { user } } = await anonClient.auth.getUser(token);
    if (!user) return new Response('Unauthorized', { status: 401, headers: CORS_HEADERS });
    testUserId = user.id;
  }

  const now = new Date();

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

  if (testUserId) {
    const { data: claimed, error: rpcError } = await supabase.rpc('claim_test_slot', {
      p_user_id: testUserId, p_channel: 'email', p_cooldown_seconds: TEST_COOLDOWN_SECONDS,
    });
    if (rpcError) {
      console.error('claim_test_slot error:', rpcError.message);
      return jsonResponse({ error: 'internal' }, 500);
    }
    if (!claimed) return jsonResponse({ error: 'too_soon', retryAfter: TEST_COOLDOWN_SECONDS }, 429);
  }

  let query = supabase
    .from('profiles')
    .select('user_id, email_notif_location, email_notif_lat, email_notif_lon, email_notif_time1, email_notif_time2, email_notif_range_from, email_notif_range_to, email_notif_min_wind, email_notif_tz, email_notif_dirs')
    .eq('email_notif_enabled', true)
    .not('email_notif_lat', 'is', null);

  if (testUserId) {
    query = query.eq('user_id', testUserId);
  }

  const { data: profiles, error } = await query;

  if (error) {
    console.error('DB error:', error.message);
    return jsonResponse({ error: 'internal' }, 500);
  }

  const isDue = (p: ScheduledProfile, hour: string) =>
    !!testUserId || p.email_notif_time1 === hour || p.email_notif_time2 === hour;

  // Profiles with a known timezone are filtered here, before calling Open-Meteo;
  // the others are filtered once the forecast tells it
  const candidates = ((profiles ?? []) as ScheduledProfile[])
    .filter(p => HHMM.test(p.email_notif_range_from ?? '') && HHMM.test(p.email_notif_range_to ?? ''))
    .filter(p => {
      const hour = localHourIn(p.email_notif_tz, now);
      return !hour || isDue(p, hour);
    });

  const results: string[] = [];
  let due = 0;
  for (const p of candidates) {
    let to: string | null | undefined = null;
    try {
      const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${p.email_notif_lat}&longitude=${p.email_notif_lon}&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m,wind_speed_100m,wind_direction_100m,weathercode&wind_speed_unit=kmh&timezone=auto&forecast_days=1`;
      const wx   = await (await fetch(wxUrl)).json();

      // Profiles saved before the tz column existed
      let tz = localHourIn(p.email_notif_tz, now) ? p.email_notif_tz! : null;
      if (!tz) {
        tz = typeof wx.timezone === 'string' && localHourIn(wx.timezone, now) ? wx.timezone as string : 'Europe/Madrid';
        await supabase.from('profiles').update({ email_notif_tz: tz }).eq('user_id', p.user_id);
      }
      const localHour = localHourIn(tz, now)!;
      if (!isDue(p, localHour)) continue;
      due++;

      // Only the account email, already verified by Supabase Auth: a free-text
      // address would let anyone send our emails to third parties.
      const { data: authData } = await supabase.auth.admin.getUserById(p.user_id);
      to = authData?.user?.email_confirmed_at ? authData.user.email : null;
      if (!to) {
        results.push(`❌ ${p.user_id}: sin email verificado`);
        continue;
      }
      preferWind100(wx.hourly);
      const html = buildHtml(p, wx.hourly as WxHourly, dateLabelIn(tz, now));
      const location = String(p.email_notif_location ?? '').replace(/\s+/g, ' ').slice(0, 80);
      const subject = `💨 Previsión ${location} · ${localHour}`;

      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: { name: FROM_NAME, email: FROM_EMAIL },
          to: [{ email: to }],
          subject,
          htmlContent: html,
        }),
      });

      const body = await res.text();
      if (!res.ok) {
        console.error(`Brevo error for ${p.user_id}:`, body);
        results.push(`❌ ${to}: error del proveedor de email`);
      } else {
        results.push(`✅ ${to}`);
      }
    } catch (e) {
      console.error(`Send error for ${p.user_id}:`, (e as Error).message);
      results.push(`❌ ${to ?? p.user_id}: error al enviar`);
    }
  }

  return jsonResponse({ sent: results.filter(r => r.startsWith('✅')).length, total: due, results, testMode: !!testUserId });
});
