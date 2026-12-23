import { useState, useEffect, useId } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Send, Plus, Trash2 } from 'lucide-react';
import { SearchWithSuggestions } from '@/components/SearchSuggestions';
import { DirectionPicker } from '@/components/DirectionPicker';
import { PushAlertSection } from '@/components/PushAlertSection';

export interface SpotConfig {
  id: string;
  name: string;
  location: string;
  lat: number | null;
  lon: number | null;
  minWindKn: number;
}

export interface AppSettings {
  minWindKn: number;
  gridFromHour: string;
  gridToHour: string;
  spots: SpotConfig[];
  emailEnabled: boolean;
  emailLocation: string;
  emailTime1: string;
  emailTime2: string;
  emailRangeFrom: string;
  emailRangeTo: string;
  emailDirs: number[];
  whatsappAlertEnabled: boolean;
  callmebotApiKey: string;
  whatsappAlertLocation: string;
  whatsappAlertTime1: string;
  whatsappAlertTime2: string;
  whatsappAlertRangeFrom: string;
  whatsappAlertRangeTo: string;
  whatsappAlertDirs: number[];
}

const STORAGE_KEY = 'windradar-settings';

const defaultSettings: AppSettings = {
  minWindKn: 10,
  gridFromHour: '00:00',
  gridToHour: '23:00',
  spots: [],
  emailEnabled: false,
  emailLocation: '',
  emailTime1: '07:00',
  emailTime2: '',
  emailRangeFrom: '06:00',
  emailRangeTo: '20:00',
  emailDirs: [],
  whatsappAlertEnabled: false,
  callmebotApiKey: '',
  whatsappAlertLocation: '',
  whatsappAlertTime1: '07:00',
  whatsappAlertTime2: '',
  whatsappAlertRangeFrom: '06:00',
  whatsappAlertRangeTo: '20:00',
  whatsappAlertDirs: [],
};

// eslint-disable-next-line react-refresh/only-export-components
export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...defaultSettings, ...JSON.parse(raw) };
  } catch (_) {
    // corrupted localStorage — fall back to defaults
  }
  return { ...defaultSettings };
}

function saveDisplaySettings(s: AppSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    minWindKn: s.minWindKn,
    gridFromHour: s.gridFromHour,
    gridToHour: s.gridToHour,
    spots: s.spots,
  }));
}

const ALL_HOURS = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);

async function geocode(location: string): Promise<{ lat: number; lon: number; tz: string | null } | null> {
  try {
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=es&format=json`
    );
    const data = await res.json();
    if (data.results?.length) {
      const r = data.results[0];
      return { lat: r.latitude, lon: r.longitude, tz: typeof r.timezone === 'string' ? r.timezone : null };
    }
  } catch (_) {
    // network error — caller will handle null
  }
  return null;
}

function SpotRow({ spot, onChange, onDelete }: {
  spot: SpotConfig; onChange: (s: SpotConfig) => void; onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2 rounded-lg border border-border bg-secondary/30 p-3">
      <div className="flex items-center gap-2">
        <input
          value={spot.name}
          onChange={e => onChange({ ...spot, name: e.target.value })}
          placeholder={t('settings.spotName')}
          aria-label={t('settings.spotName')}
          className="flex-1 rounded-md border border-border bg-secondary px-2.5 py-1.5 font-mono text-[0.78rem] text-foreground outline-none focus:border-primary"
        />
        <button onClick={onDelete} aria-label={t('settings.deleteSpot')} className="rounded-md p-2 text-muted-foreground hover:text-destructive">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <SearchWithSuggestions
        key={spot.id}
        initialQuery={spot.location}
        hideHistory
        compact
        onSelect={(locationName, lat, lon) => onChange({ ...spot, location: locationName, lat, lon })}
      />
      {spot.lat !== null && spot.lon !== null && (
        <p className="text-[0.62rem] text-muted-foreground">
          {spot.lat.toFixed(4)}°N {Math.abs(spot.lon).toFixed(4)}°{spot.lon < 0 ? 'W' : 'E'}
        </p>
      )}
      <div className="flex items-center gap-3 pt-1">
        <span className="flex-shrink-0 text-[0.62rem] uppercase tracking-widest text-muted-foreground">{t('settings.spotMinWind')}</span>
        <Slider
          aria-label={t('settings.spotMinWindAria', { name: spot.name || t('settings.spotName') })}
          value={[spot.minWindKn]}
          onValueChange={([v]) => onChange({ ...spot, minWindKn: v })}
          min={5} max={30} step={1}
          className="flex-1"
        />
        <span className="w-12 flex-shrink-0 rounded border border-border bg-secondary px-1.5 py-0.5 text-center font-mono text-[0.75rem] font-bold text-foreground">
          {spot.minWindKn} kn
        </span>
      </div>
    </div>
  );
}

export function SettingsPanel({
  settings,
  onChange,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: {
  settings: AppSettings;
  onChange: (s: AppSettings) => void;
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const uid = useId();
  const fid = (name: string) => `${uid}-${name}`;
  const [local, setLocal] = useState<AppSettings>(settings);
  const [internalOpen, setInternalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [testingWa, setTestingWa] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const setOpen = (v: boolean) => {
    setInternalOpen(v);
    controlledOnOpenChange?.(v);
  };

  useEffect(() => {
    setLocal(prev => ({
      ...prev,
      minWindKn: settings.minWindKn,
      gridFromHour: settings.gridFromHour,
      gridToHour: settings.gridToHour,
      spots: settings.spots,
    }));
  }, [settings]);

  // Load email/WhatsApp settings from Supabase when dialog opens
  useEffect(() => {
    if (!open || !user) return;
    setEmailLoading(true);
    (async () => {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('email_notif_enabled, email_notif_location, email_notif_time1, email_notif_time2, email_notif_range_from, email_notif_range_to, email_notif_dirs, whatsapp_alert_enabled, callmebot_apikey, whatsapp_alert_location, whatsapp_alert_time1, whatsapp_alert_time2, whatsapp_alert_range_from, whatsapp_alert_range_to, whatsapp_alert_dirs')
          .eq('user_id', user.id)
          .single();
        if (data) {
          setLocal(prev => ({
            ...prev,
            emailEnabled:          data.email_notif_enabled ?? false,
            emailLocation:         data.email_notif_location ?? '',
            emailTime1:            data.email_notif_time1 ?? '07:00',
            emailTime2:            data.email_notif_time2 ?? '',
            emailRangeFrom:        data.email_notif_range_from ?? '06:00',
            emailRangeTo:          data.email_notif_range_to ?? '20:00',
            emailDirs:             data.email_notif_dirs ?? [],
            whatsappAlertEnabled:  data.whatsapp_alert_enabled ?? false,
            callmebotApiKey:       data.callmebot_apikey ?? '',
            whatsappAlertLocation: data.whatsapp_alert_location ?? '',
            whatsappAlertTime1:    data.whatsapp_alert_time1 ?? '07:00',
            whatsappAlertTime2:    data.whatsapp_alert_time2 ?? '',
            whatsappAlertRangeFrom: data.whatsapp_alert_range_from ?? '06:00',
            whatsappAlertRangeTo:   data.whatsapp_alert_range_to ?? '20:00',
            whatsappAlertDirs:      data.whatsapp_alert_dirs ?? [],
          }));
        }
      } finally {
        setEmailLoading(false);
      }
    })();
  }, [open, user]);

  const update = (patch: Partial<AppSettings>) => setLocal(prev => ({ ...prev, ...patch }));

  const addSpot = () => setLocal(prev => ({
    ...prev,
    spots: [...prev.spots, { id: crypto.randomUUID(), name: '', location: '', lat: null, lon: null, minWindKn: 10 }],
  }));

  const updateSpot = (i: number, s: SpotConfig) => setLocal(prev => ({
    ...prev,
    spots: prev.spots.map((sp, j) => j === i ? s : sp),
  }));

  const deleteSpot = (i: number) => setLocal(prev => ({
    ...prev,
    spots: prev.spots.filter((_, j) => j !== i),
  }));

  const handleTestEmail = async () => {
    if (!user) { toast.error(t('settings.loginRequired')); return; }
    setTestingEmail(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session');
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-forecast-email`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: '{}',
        }
      );
      if (res.status === 429) { toast.error(t('settings.testTooSoon')); return; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const results: string[] = data?.results ?? [];
      if (results.length === 0) {
        toast.error(t('settings.testEmailNoConfig'));
      } else if (data?.sent > 0) {
        toast.success(results[0]);
      } else {
        toast.error(results[0]);
      }
    } catch {
      toast.error(t('settings.testEmailError'));
    } finally {
      setTestingEmail(false);
    }
  };

  const handleTestWhatsapp = async () => {
    if (!user) { toast.error(t('settings.loginRequired')); return; }
    if (!local.callmebotApiKey.trim()) { toast.error(t('settings.callmebotApiKeyRequired')); return; }
    setTestingWa(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session');
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-whatsapp-alerts`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: '{}',
        }
      );
      if (res.status === 429) { toast.error(t('settings.testTooSoon')); return; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const results: string[] = data?.results ?? [];
      if (results.length === 0) {
        toast.error(t('settings.testWhatsappNoConfig'));
      } else if (data?.sent > 0) {
        toast.success(results[0]);
      } else {
        toast.error(results[0]);
      }
    } catch {
      toast.error(t('settings.testWhatsappError'));
    } finally {
      setTestingWa(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);

    saveDisplaySettings(local);
    onChange(local);

    if (local.emailEnabled && !user) {
      toast.error(t('settings.loginRequired'));
      setSaving(false);
      setOpen(false);
      return;
    }

    if (user) {
      const emailQuery = local.emailEnabled ? local.emailLocation.trim() : '';
      // Geocoded even with WhatsApp off: push alerts share this location
      const alertQuery = local.whatsappAlertLocation.trim();
      const [emailGeo, alertGeo] = await Promise.all([
        emailQuery ? geocode(emailQuery) : Promise.resolve(null),
        alertQuery ? geocode(alertQuery) : Promise.resolve(null),
      ]);
      if ((emailQuery && !emailGeo) || (alertQuery && !alertGeo)) {
        toast.error(t('settings.geoError'));
        setSaving(false);
        return;
      }
      const lat = emailGeo?.lat ?? null;
      const lon = emailGeo?.lon ?? null;
      const waLat = alertGeo?.lat ?? null;
      const waLon = alertGeo?.lon ?? null;
      const waTz = alertGeo?.tz ?? null;

      const { error } = await supabase
        .from('profiles')
        .update({
          email_notif_enabled:       local.emailEnabled,
          email_notif_location:      local.emailLocation.trim() || null,
          email_notif_lat:           lat,
          email_notif_lon:           lon,
          email_notif_time1:         local.emailTime1,
          email_notif_time2:         local.emailTime2 || null,
          email_notif_range_from:    local.emailRangeFrom,
          email_notif_range_to:      local.emailRangeTo,
          email_notif_tz:            emailGeo?.tz ?? null,
          email_notif_dirs:          local.emailDirs.length ? local.emailDirs : null,
          email_notif_min_wind:      local.minWindKn,
          whatsapp_alert_enabled:    local.whatsappAlertEnabled,
          callmebot_apikey:          local.callmebotApiKey.trim() || null,
          whatsapp_alert_location:   local.whatsappAlertLocation.trim() || null,
          whatsapp_alert_lat:        waLat,
          whatsapp_alert_lon:        waLon,
          whatsapp_alert_tz:         waTz,
          whatsapp_alert_time1:      local.whatsappAlertTime1,
          whatsapp_alert_time2:      local.whatsappAlertTime2 || null,
          whatsapp_alert_range_from: local.whatsappAlertRangeFrom,
          whatsapp_alert_range_to:   local.whatsappAlertRangeTo,
          whatsapp_alert_dirs:       local.whatsappAlertDirs.length ? local.whatsappAlertDirs : null,
        })
        .eq('user_id', user.id);

      if (error) {
        toast.error(t('settings.saveError'));
        setSaving(false);
        return;
      }

      if (local.emailEnabled) toast.success(t('settings.emailSaved'));
      if (local.whatsappAlertEnabled) toast.success(t('settings.whatsappAlertSaved'));
    }

    setSaving(false);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {controlledOpen === undefined && (
        <DialogTrigger asChild>
          <button className="rounded-lg border border-border bg-transparent px-3 py-2 font-display text-[0.72rem] font-bold text-muted-foreground transition-all hover:border-primary hover:text-primary sm:px-4 sm:text-[0.78rem]">
            {t('settings.title')}
          </button>
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-lg">{t('settings.title')}</DialogTitle>
        </DialogHeader>

        <div className="py-2">
          <div className="md:grid md:grid-cols-2 md:gap-x-8">
            {/* Left column: display settings + spots */}
            <div className="space-y-6">
              <section>
                <h4 className="mb-2 text-sm font-bold text-foreground">{t('settings.windThreshold')}</h4>
                <p className="mb-3 text-[0.7rem] text-muted-foreground">{t('settings.windThresholdDesc')}</p>
                <div className="flex items-center gap-4">
                  <Slider
                    aria-label={t('settings.windThresholdAria')}
                    value={[local.minWindKn]}
                    onValueChange={([v]) => update({ minWindKn: v })}
                    min={5} max={30} step={1}
                    className="flex-1"
                  />
                  <span className="w-14 rounded-md border border-border bg-secondary px-2 py-1 text-center font-mono text-sm font-bold text-foreground">
                    {local.minWindKn} kn
                  </span>
                </div>
              </section>

              <section>
                <h4 className="mb-2 text-sm font-bold text-foreground">{t('settings.hourRange')}</h4>
                <p className="mb-3 text-[0.7rem] text-muted-foreground">{t('settings.hourRangeDesc')}</p>
                <div className="flex items-center gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor={fid('gridFromHour')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.from')}</label>
                    <select id={fid('gridFromHour')} value={local.gridFromHour} onChange={e => update({ gridFromHour: e.target.value })}
                      className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                      {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor={fid('gridToHour')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.to')}</label>
                    <select id={fid('gridToHour')} value={local.gridToHour} onChange={e => update({ gridToHour: e.target.value })}
                      className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                      {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                    </select>
                  </div>
                </div>
              </section>

              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-bold text-foreground">{t('settings.spotsTitle')}</h4>
                  <button
                    onClick={addSpot}
                    className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-[0.72rem] font-semibold text-primary transition-all hover:bg-primary/20"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    {t('settings.addSpot')}
                  </button>
                </div>
                <p className="mb-3 text-[0.7rem] text-muted-foreground">
                  {t('settings.spotsDesc')}
                </p>
                <div className="space-y-3">
                  {local.spots.length === 0 && (
                    <p className="py-4 text-center text-[0.7rem] text-muted-foreground">{t('settings.noSpots')}</p>
                  )}
                  {local.spots.map((spot, i) => (
                    <SpotRow
                      key={spot.id}
                      spot={spot}
                      onChange={s => updateSpot(i, s)}
                      onDelete={() => deleteSpot(i)}
                    />
                  ))}
                </div>
              </section>
            </div>

            {/* Right column: notifications */}
            <div className="mt-6 space-y-6 md:mt-0 md:border-l md:pl-8">
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h4 id={fid('emailNotif')} className="text-sm font-bold text-foreground">{t('settings.emailNotif')}</h4>
                  <Switch aria-labelledby={fid('emailNotif')} checked={local.emailEnabled} onCheckedChange={v => update({ emailEnabled: v })} disabled={emailLoading} />
                </div>
                <p className="mb-3 text-[0.7rem] text-muted-foreground">{t('settings.emailNotifDesc')}</p>

                {!user && local.emailEnabled && (
                  <p className="mb-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[0.7rem] text-amber-700">
                    {t('settings.loginRequired')}
                  </p>
                )}

                <div className={`space-y-3 transition-opacity ${local.emailEnabled ? 'opacity-100' : 'pointer-events-none opacity-40'}`}>
                  <div className="flex flex-col gap-1">
                    <span className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.emailLabel')}</span>
                    <p className="rounded-md border border-border bg-secondary/50 px-2.5 py-1.5 font-mono text-[0.78rem] text-muted-foreground">
                      {user?.email ?? '—'}
                    </p>
                    <p className="text-[0.65rem] text-muted-foreground">{t('settings.emailAccountNote')}</p>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor={fid('emailLocation')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.locationLabel')}</label>
                    <input id={fid('emailLocation')} value={local.emailLocation} onChange={e => update({ emailLocation: e.target.value })}
                      placeholder={t('settings.locationPlaceholder')}
                      className="rounded-md border border-border bg-secondary px-2.5 py-1.5 font-mono text-[0.78rem] text-foreground outline-none focus:border-primary" />
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor={fid('emailTime1')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.sendTime1')}</label>
                      <select id={fid('emailTime1')} value={local.emailTime1} onChange={e => update({ emailTime1: e.target.value })}
                        className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                        {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor={fid('emailTime2')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">
                        {t('settings.sendTime2')} <span className="normal-case text-muted-foreground">{t('settings.optional')}</span>
                      </label>
                      <select id={fid('emailTime2')} value={local.emailTime2} onChange={e => update({ emailTime2: e.target.value })}
                        className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                        <option value="">{t('settings.disabled')}</option>
                        {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor={fid('emailRangeFrom')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.rangeFrom')}</label>
                      <select id={fid('emailRangeFrom')} value={local.emailRangeFrom} onChange={e => update({ emailRangeFrom: e.target.value })}
                        className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                        {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor={fid('emailRangeTo')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.rangeTo')}</label>
                      <select id={fid('emailRangeTo')} value={local.emailRangeTo} onChange={e => update({ emailRangeTo: e.target.value })}
                        className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                        {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.alertDirs')}</span>
                    <p className="text-[0.68rem] text-muted-foreground">{t('settings.emailDirsDesc')}</p>
                    <DirectionPicker
                      value={local.emailDirs}
                      onChange={dirs => update({ emailDirs: dirs })}
                      disabled={emailLoading}
                    />
                  </div>

                  <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-[0.67rem] leading-relaxed text-muted-foreground">
                    <strong className="text-primary">ℹ️</strong> {t('settings.emailNote')}
                  </div>

                  <button
                    onClick={handleTestEmail}
                    disabled={testingEmail || !user}
                    className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-[0.75rem] font-semibold text-primary transition-all hover:bg-primary/20 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    {testingEmail ? t('settings.testEmailSending') : t('settings.testEmail')}
                  </button>
                </div>
              </section>

              <section>
                <h4 className="mb-2 text-sm font-bold text-foreground">{t('settings.windAlerts')}</h4>
                <p className="mb-3 text-[0.7rem] text-muted-foreground">{t('settings.windAlertsDesc')}</p>

                <div className="space-y-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor={fid('alertLocation')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.locationLabel')}</label>
                    <input
                      id={fid('alertLocation')}
                      value={local.whatsappAlertLocation}
                      onChange={e => update({ whatsappAlertLocation: e.target.value })}
                      placeholder={t('settings.locationPlaceholder')}
                      className="rounded-md border border-border bg-secondary px-2.5 py-1.5 font-mono text-[0.78rem] text-foreground outline-none focus:border-primary"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor={fid('whatsappAlertTime1')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.sendTime1')}</label>
                      <select id={fid('whatsappAlertTime1')} value={local.whatsappAlertTime1} onChange={e => update({ whatsappAlertTime1: e.target.value })}
                        className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                        {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor={fid('whatsappAlertTime2')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">
                        {t('settings.sendTime2')} <span className="normal-case text-muted-foreground">{t('settings.optional')}</span>
                      </label>
                      <select id={fid('whatsappAlertTime2')} value={local.whatsappAlertTime2} onChange={e => update({ whatsappAlertTime2: e.target.value })}
                        className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                        <option value="">{t('settings.disabled')}</option>
                        {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor={fid('whatsappAlertRangeFrom')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.rangeFrom')}</label>
                      <select id={fid('whatsappAlertRangeFrom')} value={local.whatsappAlertRangeFrom} onChange={e => update({ whatsappAlertRangeFrom: e.target.value })}
                        className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                        {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor={fid('whatsappAlertRangeTo')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.rangeTo')}</label>
                      <select id={fid('whatsappAlertRangeTo')} value={local.whatsappAlertRangeTo} onChange={e => update({ whatsappAlertRangeTo: e.target.value })}
                        className="rounded-md border border-border bg-secondary px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary">
                        {ALL_HOURS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.alertDirs')}</span>
                    <p className="text-[0.68rem] text-muted-foreground">{t('settings.alertDirsDesc')}</p>
                    <DirectionPicker
                      value={local.whatsappAlertDirs}
                      onChange={dirs => update({ whatsappAlertDirs: dirs })}
                      disabled={emailLoading}
                    />
                  </div>

                  <div className="space-y-3 rounded-lg border border-border bg-secondary/30 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <h5 id={fid('whatsappAlert')} className="text-[0.8rem] font-bold text-foreground">{t('settings.whatsappAlert')}</h5>
                      <Switch aria-labelledby={fid('whatsappAlert')} checked={local.whatsappAlertEnabled} onCheckedChange={v => update({ whatsappAlertEnabled: v })} disabled={emailLoading} />
                    </div>
                    <p className="text-[0.7rem] text-muted-foreground">{t('settings.whatsappAlertDesc')}</p>

                    {!user && local.whatsappAlertEnabled && (
                      <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[0.7rem] text-amber-700">
                        {t('settings.loginRequired')}
                      </p>
                    )}

                    <div className={`space-y-3 transition-opacity ${local.whatsappAlertEnabled ? 'opacity-100' : 'pointer-events-none opacity-40'}`}>
                      <div className="rounded-md border border-green-500/20 bg-green-500/5 p-3 text-[0.67rem] leading-relaxed text-muted-foreground">
                        <strong className="text-green-600">📱</strong> {t('settings.callmebotActivation')}
                      </div>

                      <div className="flex flex-col gap-1">
                        <label htmlFor={fid('callmebotApiKey')} className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">{t('settings.callmebotApiKey')}</label>
                        <input
                          id={fid('callmebotApiKey')}
                          value={local.callmebotApiKey}
                          onChange={e => update({ callmebotApiKey: e.target.value })}
                          placeholder="1234567"
                          className="rounded-md border border-border bg-secondary px-2.5 py-1.5 font-mono text-[0.78rem] text-foreground outline-none focus:border-primary"
                        />
                      </div>

                      <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-[0.67rem] leading-relaxed text-muted-foreground">
                        <strong className="text-primary">ℹ️</strong> {t('settings.whatsappAlertNote')}
                      </div>

                      <button
                        onClick={handleTestWhatsapp}
                        disabled={testingWa || !user}
                        className="flex items-center gap-2 rounded-lg border border-green-500/40 bg-green-500/10 px-3 py-2 text-[0.75rem] font-semibold text-green-700 transition-all hover:bg-green-500/20 disabled:opacity-50 dark:text-green-400"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        {testingWa ? t('settings.testWhatsappSending') : t('settings.testWhatsapp')}
                      </button>
                    </div>
                  </div>

                  <PushAlertSection />
                </div>
              </section>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button onClick={() => setOpen(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary">
            {t('settings.cancel')}
          </button>
          <button onClick={handleSave} disabled={saving}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-all hover:brightness-110 disabled:opacity-60">
            {saving ? t('settings.saving') : t('settings.save')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
