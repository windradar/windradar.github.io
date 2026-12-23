import { useEffect, useState, useCallback, useId } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, ExternalLink, Pencil, X, Share2, LayoutTemplate } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { withSignedPhotos } from '@/lib/material-photos';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { SearchWithSuggestions } from '@/components/SearchSuggestions';
import { kmhToKnots, localDateStr, humanDate, windInfo, dirArrow, preferWind100 } from '@/lib/weather-helpers';
import MaterialSelect from '@/components/MaterialSelect';
import SportSelect from '@/components/SportSelect';
import type { Sport } from '@/components/MaterialsManager';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import SessionStoryShare from '@/components/SessionStoryShare';
import { SessionsDashboard } from '@/components/SessionsDashboard';
import type { Session, Snapshot, SessionMaterial } from '@/lib/session-stats';
import type { Json } from '@/integrations/supabase/types';
import { useWindUnit, windFromKnots, formatWind, WIND_UNIT_LABEL } from '@/lib/wind-units';
import { fillSnapshotFromStation } from '@/lib/station-session';

const PAGE_SIZE = 30;

const HOURS = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);

export default function Sessions() {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language?.startsWith('ca') ? 'ca-ES' : 'es-ES';
  const fid = useId();
  const { user } = useAuth();
  const unit = useWindUnit();
  // Snapshots are stored in knots
  const fmtKn = (kn: number) => formatWind(windFromKnots(kn, unit), unit);

  const urlSchema = z.string().trim().url(t('sessions.invalidTrackingUrl')).max(500)
    .refine(u => /^https?:\/\//i.test(u), t('sessions.invalidTrackingUrl'))
    .optional().or(z.literal(''));
  const [sessions, setSessions] = useState<Session[]>([]);
  const [displayedSessions, setDisplayedSessions] = useState<Session[]>([]);
  // The dashboard needs every session; the list only renders a page at a time
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [displayedSessions]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null); // null = nueva, id = editando
  const [materialPhotos, setMaterialPhotos] = useState<Record<string, string>>({});
  const [enlargedPhoto, setEnlargedPhoto] = useState<string | null>(null);
  const [storySession, setStorySession] = useState<Session | null>(null);

  // form state
  const [date, setDate] = useState(localDateStr(new Date()));
  const [startH, setStartH] = useState('10:00');
  const [endH, setEndH] = useState('13:00');
  const [locName, setLocName] = useState('');
  const [locLat, setLocLat] = useState<number | null>(null);
  const [locLon, setLocLon] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot[] | null>(null);
  const [loadingSnap, setLoadingSnap] = useState(false);
  const [sports, setSports] = useState<Sport[]>([]);
  const [sportId, setSportId] = useState<string | null>(null);
  const [materials, setMaterials] = useState<Record<string, string>>({});
  const [trackingUrl, setTrackingUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // tracking de "ubicación/fecha/hora cambiadas desde la carga" para auto-invalidar snapshot al editar
  const [origKey, setOrigKey] = useState<string>('');

  const loadSessions = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase.from('training_sessions')
      .select('*').order('session_date', { ascending: false }).order('start_time', { ascending: false });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    // weather_snapshot and materials are JSON columns written by this page with these shapes
    setSessions((data as unknown as Session[]) || []);
  }, [user]);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  useEffect(() => {
    if (!user) return;
    supabase.from('material_items').select('name, photo_url').not('photo_url', 'is', null)
      .then(async ({ data }) => {
        if (!data) return;
        const map: Record<string, string> = {};
        for (const it of await withSignedPhotos(data)) { if (it.photo_url) map[it.name] = it.photo_url; }
        setMaterialPhotos(map);
      });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    supabase.from('sports').select('*').order('sort_order').order('name')
      .then(({ data }) => { if (data) setSports(data as Sport[]); });
  }, [user]);

  const fetchWeatherSnapshot = useCallback(async () => {
    if (locLat === null || locLon === null) {
      toast.error(t('sessions.selectLocationFirst'));
      return;
    }
    if (startH >= endH) { toast.error(t('sessions.timeError')); return; }

    setLoadingSnap(true);
    try {
      const today = localDateStr(new Date());
      const isPast = date < today;

      let url: string;
      if (!isPast) {
        url = `https://api.open-meteo.com/v1/forecast?latitude=${locLat}&longitude=${locLon}&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,wind_speed_100m,wind_direction_100m&wind_speed_unit=kmh&timezone=auto&start_date=${date}&end_date=${date}`;
      } else {
        url = `https://archive-api.open-meteo.com/v1/archive?latitude=${locLat}&longitude=${locLon}&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,wind_speed_100m,wind_direction_100m&wind_speed_unit=kmh&timezone=auto&start_date=${date}&end_date=${date}`;
      }
      const marUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${locLat}&longitude=${locLon}&hourly=wave_height&timezone=auto&start_date=${date}&end_date=${date}`;

      const [wxRes, marRes] = await Promise.all([
        fetch(url).then(r => r.json()),
        fetch(marUrl).then(r => r.ok ? r.json() : null).catch(() => null),
      ]);

      if (!wxRes.hourly) throw new Error(t('sessions.noDataForDate'));
      const hourly = preferWind100(wxRes).hourly;

      const snap: Snapshot[] = [];
      for (let i = 0; i < hourly.time.length; i++) {
        const t = hourly.time[i];
        const hr = t.slice(11, 16);
        if (hr < startH || hr > endH) continue;
        const wd = hourly.wind_direction_10m[i] || 0;
        snap.push({
          hour: hr,
          wind_kn: Math.round(kmhToKnots(hourly.wind_speed_10m[i] || 0)),
          gust_kn: Math.round(kmhToKnots(hourly.wind_gusts_10m[i] || 0)),
          dir_deg: Math.round(wd),
          dir_short: windInfo(wd).short,
          wave_m: marRes?.hourly?.wave_height?.[i] ?? null,
          temp: hourly.temperature_2m[i] ?? null,
        });
      }
      if (!snap.length) throw new Error(t('sessions.noDataForRange'));
      // With a weather station near the spot, its measurements replace the forecast
      const fill = await fillSnapshotFromStation(snap, locLat, locLon, date);
      setSnapshot(fill.snapshot);
      if (fill.applied > 0 && fill.stationName) {
        toast.info(t('sessions.stationApplied', { name: fill.stationName, count: fill.applied }));
      }
      setOrigKey(`${date}|${startH}|${endH}|${locLat}|${locLon}`);
      toast.success(t('sessions.hoursLoaded', { count: snap.length }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('sessions.loadError'));
      setSnapshot(null);
    } finally {
      setLoadingSnap(false);
    }
  }, [locLat, locLon, date, startH, endH, t]);

  // Auto-invalidar snapshot cuando cambian fecha/hora/ubicación respecto al origen
  useEffect(() => {
    if (!showForm || !origKey) return;
    const currentKey = `${date}|${startH}|${endH}|${locLat}|${locLon}`;
    if (currentKey !== origKey && snapshot) {
      setSnapshot(null);
      toast.info(t('sessions.dataDiscarded'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, startH, endH, locLat, locLon]);

  const resetForm = () => {
    setDate(localDateStr(new Date())); setStartH('10:00'); setEndH('13:00');
    setLocName(''); setLocLat(null); setLocLon(null); setSnapshot(null);
    setSportId(null);
    setMaterials({});
    setTrackingUrl(''); setNotes('');
    setEditingId(null);
    setOrigKey('');
  };

  const openNewForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (s: Session) => {
    setEditingId(s.id);
    setDate(s.session_date);
    setStartH(s.start_time);
    setEndH(s.end_time);
    setLocName(s.location_name || '');
    setLocLat(s.location_lat);
    setLocLon(s.location_lon);
    setSnapshot(Array.isArray(s.weather_snapshot) ? s.weather_snapshot : null);
    setSportId(sports.find(sp => sp.name === s.sport_name)?.id ?? null);
    setMaterials(Object.fromEntries((s.materials || []).map(m => [m.category_id, m.name])));
    setTrackingUrl(s.tracking_url || '');
    setNotes(s.notes || '');
    setOrigKey(`${s.session_date}|${s.start_time}|${s.end_time}|${s.location_lat}|${s.location_lon}`);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveSession = async () => {
    if (!user) return;
    if (!locName) { toast.error(t('sessions.noLocation')); return; }
    if (startH >= endH) { toast.error(t('sessions.timeError')); return; }

    if (trackingUrl) {
      const u = urlSchema.safeParse(trackingUrl);
      if (!u.success) { toast.error(t('sessions.invalidTrackingUrl')); return; }
    }

    const materialsPayload: SessionMaterial[] = Object.entries(materials)
      .filter(([, name]) => name?.trim())
      .map(([category_id, name]) => ({ category_id, name: name.trim() }));

    const payload = {
      session_date: date,
      start_time: startH,
      end_time: endH,
      location_name: locName,
      location_lat: locLat,
      location_lon: locLon,
      weather_snapshot: snapshot as unknown as Json,
      sport_name: sports.find(sp => sp.id === sportId)?.name || null,
      materials: materialsPayload as unknown as Json,
      tracking_url: trackingUrl.trim() || null,
      notes: notes.trim() || null,
    };

    setSaving(true);
    let error;
    if (editingId) {
      ({ error } = await supabase.from('training_sessions').update(payload).eq('id', editingId));
    } else {
      ({ error } = await supabase.from('training_sessions').insert({ user_id: user.id, ...payload }));
    }
    setSaving(false);

    if (error) { toast.error(error.message); return; }
    toast.success(editingId ? t('sessions.sessionUpdated') : t('sessions.sessionSaved'));
    resetForm();
    setShowForm(false);
    loadSessions();
  };

  const deleteSession = async (id: string) => {
    if (!confirm(t('sessions.deleteConfirm'))) return;
    const { error } = await supabase.from('training_sessions').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success(t('sessions.deleted'));
    setSessions(s => s.filter(x => x.id !== id));
  };

  return (
    <div className="min-h-screen bg-background px-4 py-6">
      <div className="mx-auto max-w-4xl">
        <Link to="/" className="mb-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
          <ArrowLeft size={14} /> {t('common.back')}
        </Link>

        <div className="mb-6 flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-extrabold"><span aria-hidden="true">⛵</span> {t('sessions.title')}</h1>
          <div className="flex items-center gap-2">
            <Link data-tour="card"
              to="/sessions/card"
              title={t('storyCard.title')}
              className="flex items-center gap-1 rounded-md border border-border bg-secondary px-3 py-2 text-sm font-bold text-foreground hover:bg-secondary/70">
              <LayoutTemplate size={16} /> {t('storyCard.button')}
            </Link>
            <button data-tour="new-session"
              onClick={() => showForm ? (resetForm(), setShowForm(false)) : openNewForm()}
              aria-expanded={showForm}
              className="flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm font-bold text-primary-foreground hover:brightness-110">
              {showForm ? <><X size={16} /> {t('common.close')}</> : <><Plus size={16} /> {t('sessions.newSession')}</>}
            </button>
          </div>
        </div>

        {showForm && (
          <section className="mb-6 rounded-xl border border-primary/30 bg-card p-5">
            <h2 className="mb-4 font-display text-sm font-bold uppercase tracking-wider">
              {editingId ? t('sessions.editSession') : t('sessions.registerSession')}
            </h2>

            <div className="space-y-4">
              <div role="group" aria-labelledby={`${fid}-loc`}>
                <p id={`${fid}-loc`} className="block text-[0.65rem] uppercase tracking-widest text-muted-foreground mb-1">{t('sessions.locationLabel')}</p>
                <SearchWithSuggestions onSelect={(name, lat, lon) => { setLocName(name); setLocLat(lat); setLocLon(lon); }} />
                {locName && <p className="mt-1 text-xs text-primary"><span aria-hidden="true">📍</span> {locName}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor={`${fid}-date`} className="block text-[0.65rem] uppercase tracking-widest text-muted-foreground mb-1">{t('sessions.dateLabel')}</label>
                  <input id={`${fid}-date`} type="date" value={date} onChange={e => setDate(e.target.value)}
                    className="w-full rounded-md border border-border bg-secondary px-2 py-2 text-sm font-mono outline-none focus:border-primary" />
                </div>
                <div>
                  <label htmlFor={`${fid}-start`} className="block text-[0.65rem] uppercase tracking-widest text-muted-foreground mb-1">{t('sessions.startLabel')}</label>
                  <select id={`${fid}-start`} value={startH} onChange={e => setStartH(e.target.value)}
                    className="w-full rounded-md border border-border bg-secondary px-2 py-2 text-sm font-mono outline-none focus:border-primary">
                    {HOURS.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor={`${fid}-end`} className="block text-[0.65rem] uppercase tracking-widest text-muted-foreground mb-1">{t('sessions.endLabel')}</label>
                  <select id={`${fid}-end`} value={endH} onChange={e => setEndH(e.target.value)}
                    className="w-full rounded-md border border-border bg-secondary px-2 py-2 text-sm font-mono outline-none focus:border-primary">
                    {HOURS.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              </div>

              <button onClick={fetchWeatherSnapshot} disabled={loadingSnap || !locLat}
                className="w-full rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-bold text-primary hover:bg-primary/20 disabled:opacity-50">
                {loadingSnap ? t('sessions.loadingWeather') : snapshot ? t('sessions.reloadWeather') : t('sessions.loadWeather')}
              </button>

              {snapshot && (
                <div className="rounded-md border border-border bg-secondary/40 p-3">
                  <p className="mb-2 text-[0.65rem] uppercase tracking-widest text-muted-foreground">{t('sessions.snapshotLabel')} ({snapshot.length} h)</p>
                  <div className="space-y-1 font-mono text-xs">
                    {snapshot.map((s) => (
                      <div key={s.hour} className="flex justify-between">
                        <span className="text-muted-foreground">{s.hour}</span>
                        <span>💨 {fmtKn(s.wind_kn)}{WIND_UNIT_LABEL[unit]} ⚡{fmtKn(s.gust_kn)}{WIND_UNIT_LABEL[unit]} {dirArrow(s.dir_deg)} {windInfo(s.dir_deg).short} 🌊 {s.wave_m !== null ? s.wave_m.toFixed(1) + 'm' : '—'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <SportSelect
                sports={sports}
                value={sportId}
                onChange={setSportId}
                onCreated={sport => setSports(sp => [...sp, sport])}
              />

              <div role="group" aria-labelledby={`${fid}-mat`}>
                <p id={`${fid}-mat`} className="block text-[0.65rem] uppercase tracking-widest text-muted-foreground mb-2">{t('sessions.materialLabel')}</p>
                <MaterialSelect
                  sportId={sportId}
                  values={materials}
                  onChange={(categoryId, value) => setMaterials(m => ({ ...m, [categoryId]: value }))}
                />
              </div>

              <div>
                <label htmlFor={`${fid}-track`} className="block text-[0.65rem] uppercase tracking-widest text-muted-foreground mb-1">{t('sessions.trackingLabel')}</label>
                <input id={`${fid}-track`} type="url" value={trackingUrl} onChange={e => setTrackingUrl(e.target.value)} placeholder="https://strava.com/activities/..."
                  className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm font-mono outline-none focus:border-primary" />
              </div>

              <div>
                <label htmlFor={`${fid}-notes`} className="block text-[0.65rem] uppercase tracking-widest text-muted-foreground mb-1">{t('sessions.notesLabel')}</label>
                <textarea id={`${fid}-notes`} value={notes} onChange={e => setNotes(e.target.value)} maxLength={1000} rows={2}
                  className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm outline-none focus:border-primary" />
              </div>

              <div className="flex gap-2">
                <button onClick={saveSession} disabled={saving}
                  className="flex-1 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50">
                  {saving ? t('common.saving') : editingId ? t('sessions.saveChanges') : t('sessions.saveSession')}
                </button>
                {editingId && (
                  <button onClick={() => { resetForm(); setShowForm(false); }}
                    className="rounded-md border border-border px-4 py-2.5 text-sm text-muted-foreground hover:bg-secondary">
                    {t('common.cancel')}
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {!loading && sessions.length > 0 && (
          <div data-tour="summary"><SessionsDashboard sessions={sessions} onFilteredChange={setDisplayedSessions} /></div>
        )}

        {/* List */}
        <section data-tour="history">
          <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-muted-foreground">{t('sessions.history')}</h2>

          {loading ? (
            <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
          ) : sessions.length === 0 ? (
            <div className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">
              {t('sessions.noSessions')}
            </div>
          ) : displayedSessions.length === 0 ? (
            <div className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">
              {t('sessions.noDataInPeriod')}
            </div>
          ) : (
            <div className="space-y-3">
              {displayedSessions.slice(0, visibleCount).map(s => (
                <div key={s.id} className={`rounded-lg border bg-card p-4 ${editingId === s.id ? 'border-primary' : 'border-border'}`}>
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-display text-sm font-bold">{s.location_name || t('sessions.noLocationLabel')}</h3>
                        {s.sport_name && (
                          <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-widest text-primary">
                            {s.sport_name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {humanDate(s.session_date, dateLocale)} · {s.start_time}–{s.end_time}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => setStorySession(s)}
                        title={t('sessions.shareInstagram')}
                        aria-label={t('sessions.shareInstagram')}
                        className="rounded-md p-2 text-muted-foreground hover:text-pink-500">
                        <Share2 size={15} />
                      </button>
                      <button onClick={() => openEditForm(s)}
                        title={t('sessions.editAria')}
                        aria-label={t('sessions.editAria')}
                        className="rounded-md p-2 text-muted-foreground hover:text-primary">
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => deleteSession(s.id)}
                        title={t('sessions.deleteAria')}
                        aria-label={t('sessions.deleteAria')}
                        className="rounded-md p-2 text-muted-foreground hover:text-destructive">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {s.weather_snapshot && Array.isArray(s.weather_snapshot) && s.weather_snapshot.length > 0 && (
                    <details className="mb-2">
                      <summary className="cursor-pointer text-xs text-primary">{t('sessions.meteoData', { count: (s.weather_snapshot as Snapshot[]).length })}</summary>
                      <div className="mt-2 space-y-0.5 font-mono text-[0.7rem]">
                        {(s.weather_snapshot as Snapshot[]).map((w) => (
                          <div key={w.hour} className="flex justify-between text-muted-foreground">
                            <span>{w.hour}</span>
                            <span>💨{fmtKn(w.wind_kn)} ⚡{fmtKn(w.gust_kn)} {dirArrow(w.dir_deg)}{windInfo(w.dir_deg).short} 🌊{w.wave_m !== null ? w.wave_m.toFixed(1) + 'm' : '—'}</span>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}

                  {s.materials.length > 0 && (
                    <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="text-muted-foreground">{t('sessions.material')}: </span>
                      {s.materials.map((m, i, arr) => (
                          <span key={m.category_id} className="flex items-center gap-1">
                            {materialPhotos[m.name] && (
                              <button
                                type="button"
                                onClick={() => setEnlargedPhoto(materialPhotos[m.name])}
                                title={t('sessions.viewPhoto', { name: m.name })}
                                aria-label={t('sessions.viewPhoto', { name: m.name })}
                                className="shrink-0"
                              >
                                <img
                                  src={materialPhotos[m.name]}
                                  alt=""
                                  className="h-5 w-5 cursor-zoom-in rounded border border-border object-cover transition-colors hover:border-primary"
                                  loading="lazy"
                                />
                              </button>
                            )}
                            {m.name}
                            {i < arr.length - 1 && <span className="text-muted-foreground/50" aria-hidden="true">·</span>}
                          </span>
                        ))}
                    </div>
                  )}

                  {s.tracking_url && /^https?:\/\//i.test(s.tracking_url) && (
                    <a href={s.tracking_url} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                      <ExternalLink size={12} aria-hidden="true" /> {t('sessions.trackingLink')}
                    </a>
                  )}

                  {s.notes && <p className="mt-2 text-xs text-muted-foreground italic">"{s.notes}"</p>}
                </div>
              ))}
              {displayedSessions.length > visibleCount && (
                <button
                  onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
                  className="w-full rounded-lg border border-dashed border-border py-3 text-sm font-semibold text-primary hover:bg-primary/5"
                >
                  {t('sessions.showMore', { count: displayedSessions.length - visibleCount })}
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      <Dialog open={!!enlargedPhoto} onOpenChange={(open) => { if (!open) setEnlargedPhoto(null); }}>
        <DialogContent className="max-w-2xl border-border bg-card p-2">
          <DialogTitle className="sr-only">{t('sessions.materialPhoto')}</DialogTitle>
          {enlargedPhoto && (
            <img
              src={enlargedPhoto}
              alt={t('sessions.materialPhoto')}
              className="max-h-[85vh] w-full rounded object-contain"
            />
          )}
        </DialogContent>
      </Dialog>

      <SessionStoryShare
        session={storySession}
        materialPhotos={materialPhotos}
        onClose={() => setStorySession(null)}
      />
    </div>
  );
}
