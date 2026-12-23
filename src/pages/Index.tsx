import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { WindCharts, WindCompareChart, StationHistoryCard } from '@/components/lazy-charts';
import { loadSettings, type AppSettings, type SpotConfig } from '@/components/SettingsPanel';
import { LegalFooter } from '@/components/LegalFooter';
import { WhatsAppShareModal } from '@/components/WhatsAppShareModal';
import { FavoritesPanel } from '@/components/FavoritesPanel';
import { LiveStationCard } from '@/components/LiveStationCard';
import { StationStatsCard } from '@/components/StationStatsCard';
import { HomeHeader } from '@/components/home/HomeHeader';
import { LocationBar } from '@/components/home/LocationBar';
import { CurrentConditions } from '@/components/home/CurrentConditions';
import { HourlyForecast, type TableResolution } from '@/components/home/HourlyForecast';
import { SectionTitle } from '@/components/home/SectionTitle';
import { useSpotForecast } from '@/hooks/useSpotForecast';
import { useLiveStations, useNow, useStationDayStats, useStationHistory } from '@/hooks/useStations';
import { dayMax, directionStability, startOfLocalDay, type ForecastPoint } from '@/lib/station-stats';
import { nearestStation, isFresh, knToKmh } from '@/lib/stations';
import { loadFeaturedSpot, saveFeaturedSpot, type FeaturedSpot } from '@/lib/featured-spot';
import { FAVORITES_SYNCED_EVENT } from '@/lib/favorites-sync';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import {
  type MarineData,
  windInfo, bft, localDateStr, getLastSearch, isFavorite, toggleFavorite, getFavorites,
} from '@/lib/weather-helpers';
import { findBestWindow } from '@/lib/best-window';

export default function Index() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [whatsappNumber, setWhatsappNumber] = useState<string>('');
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [favKey, setFavKey] = useState(0);
  // favKey changes whenever a favourite is added or removed (they live in localStorage)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const favorites = useMemo(() => getFavorites(), [favKey]);
  const [whatsappModalOpen, setWhatsappModalOpen] = useState(false);
  const [tableResolution, setTableResolution] = useState<TableResolution>('1h');
  const {
    lat, lon, name, date, wx, wxDetail, mar, loading, loadingText, error, apiUpdateTime,
    selectedTime, setSelectedTime, doSearch, handleDateChange,
  } = useSpotForecast();

  const today = localDateStr(new Date());
  const minDate = localDateStr(new Date(Date.now() - 7 * 86400000));
  const maxDate = localDateStr(new Date(Date.now() + 6 * 86400000));

  const live = useLiveStations();

  // On entry everyone gets the featured station's spot first. Without one (or if the
  // station list is slow or offline) it falls back to the last search.
  const entryDoneRef = useRef(false);
  const doSearchRef = useRef(doSearch);
  doSearchRef.current = doSearch;
  const runEntry = useCallback((featured: FeaturedSpot | null | undefined) => {
    if (entryDoneRef.current) return;
    entryDoneRef.current = true;
    if (featured) {
      doSearchRef.current(featured.name, featured.lat, featured.lon);
      return;
    }
    const last = getLastSearch();
    if (last) doSearchRef.current(last.name, last.lat, last.lon);
  }, []);

  // The featured spot seen last time is shown at once, without waiting for the station list
  useEffect(() => {
    const cached = loadFeaturedSpot();
    if (cached) runEntry(cached);
  }, [runEntry]);

  useEffect(() => {
    if (!live.loaded) return;
    const featured = live.stations.find(s => s.is_featured);
    if (featured) saveFeaturedSpot(featured);
    runEntry(featured);
  }, [live.loaded, live.stations, runEntry]);

  useEffect(() => {
    const id = setTimeout(() => runEntry(undefined), 2500);
    return () => clearTimeout(id);
  }, [runEntry]);

  const refreshFavorites = useCallback(() => setFavKey(k => k + 1), []);
  const isFav = useMemo(
    () => lat !== null && lon !== null && isFavorite(lat, lon),
    // favKey: favourites live in localStorage
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lat, lon, favKey],
  );

  // Favourites merged from the account after login
  useEffect(() => {
    window.addEventListener(FAVORITES_SYNCED_EVENT, refreshFavorites);
    return () => window.removeEventListener(FAVORITES_SYNCED_EVENT, refreshFavorites);
  }, [refreshFavorites]);

  // Load WhatsApp number from profile
  useEffect(() => {
    if (!user) return;
    supabase.from('profiles').select('whatsapp_number').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => { if (data?.whatsapp_number) setWhatsappNumber(data.whatsapp_number); });
  }, [user]);

  const handleToggleFav = useCallback(() => {
    if (lat === null || lon === null) return;
    const nowFav = toggleFavorite({ name, lat, lon });
    refreshFavorites();
    toast(nowFav ? t('index.favAdded', { name }) : t('index.favRemoved', { name }));
  }, [lat, lon, name, t, refreshFavorites]);

  const handleSelectTime = (time: string) => {
    if (time === selectedTime) { setSelectedTime(null); return; }
    setSelectedTime(time);
    if (time.slice(0, 10) !== date) handleDateChange(time.slice(0, 10));
  };

  // Active data source: AROME when it covers the selected date, else seamless
  const wxDetailCoversDate = !!wxDetail?.hourly.time.some(t => t.slice(0, 10) === date);
  const activeWx = (wxDetailCoversDate ? wxDetail : wx) ?? null;

  // Marine lookup by time (works for both hourly and 15-min AROME indices)
  const marineTimeIndex = useMemo(() => {
    const idx = new Map<string, number>();
    mar?.hourly?.time?.forEach((t, i) => idx.set(t.slice(0, 13), i));
    return idx;
  }, [mar]);

  // Compute table data from active source
  const h = activeWx?.hourly;
  const allDayIdxs = useMemo(() => {
    const idxs: number[] = [];
    h?.time.forEach((t, i) => { if (t.slice(0, 10) === date) idxs.push(i); });
    return idxs;
  }, [h, date]);

  // Seamless indices kept for WhatsApp modal (needs hourly seamless data)
  const allSeamlessDayIdxs = useMemo(() => {
    const idxs: number[] = [];
    wx?.hourly?.time.forEach((t, i) => { if (t.slice(0, 10) === date) idxs.push(i); });
    return idxs;
  }, [wx, date]);

  // Selected day, filtered by settings hour range + selected time resolution
  const dayIdxs = useMemo(() => {
    if (!h) return [];
    return allDayIdxs.filter(i => {
      const t = h.time[i];
      const hr = t.slice(11, 16);
      if (hr < settings.gridFromHour || hr > settings.gridToHour) return false;
      const mm = t.slice(14, 16);
      if (tableResolution === '1h') return mm === '00';
      if (tableResolution === '30min') return mm === '00' || mm === '30';
      return true;
    });
  }, [h, allDayIdxs, settings.gridFromHour, settings.gridToHour, tableResolution]);

  const bestWindow = useMemo(() => {
    if (!h) return null;
    const idxs = allDayIdxs.filter(i => {
      const hr = h.time[i].slice(11, 16);
      return hr >= settings.gridFromHour && hr <= settings.gridToHour;
    });
    return findBestWindow(h, idxs, settings.minWindKn);
  }, [h, allDayIdxs, settings.gridFromHour, settings.gridToHour, settings.minWindKn]);

  let curRow = -1;
  if (h && date === today) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let minDiff = Infinity;
    for (let j = 0; j < dayIdxs.length; j++) {
      const t = h.time[dayIdxs[j]].slice(11, 16);
      const slotMin = parseInt(t.slice(0, 2)) * 60 + parseInt(t.slice(3, 5));
      const diff = Math.abs(slotMin - nowMin);
      if (diff < minDiff) { minDiff = diff; curRow = j; }
    }
  }
  // allDayIdxs only holds the selected date, so a selection from another day is ignored
  const selI = selectedTime && h
    ? allDayIdxs.find(i => h.time[i] === selectedTime) ?? allDayIdxs.find(i => h.time[i].slice(0, 13) === selectedTime.slice(0, 13))
    : undefined;
  const markRow = selI !== undefined ? dayIdxs.indexOf(selI) : curRow;
  const refI = selI ?? (markRow >= 0 ? dayIdxs[markRow] : (dayIdxs.length > 0 ? dayIdxs[0] : 0));

  // Marine value lookup — uses timestamp to align hourly marine with any source resolution
  const marVal = (key: keyof MarineData['hourly'], i: number): number | null => {
    if (!h || !mar?.hourly) return null;
    const hourKey = h.time[i]?.slice(0, 13);
    if (!hourKey) return null;
    const marI = marineTimeIndex.get(hourKey) ?? -1;
    if (marI < 0) return null;
    const arr = mar.hourly[key] as (number | null)[];
    const v = arr[marI];
    return v !== undefined && v !== null ? v : null;
  };

  // Card data
  const cardData = h ? (() => {
    const ws = h.wind_speed_10m[refI] || 0;
    const wd = h.wind_direction_10m[refI] || 0;
    const wg = h.wind_gusts_10m[refI] || 0;
    const wh = marVal('wave_height', refI) || 0;
    const swh = marVal('swell_wave_height', refI);
    const sst = marVal('sea_surface_temperature', refI);
    const temp = h.temperature_2m[refI];
    const code = h.weathercode[refI] || 0;
    const prec = h.precipitation[refI] || 0;
    const b = bft(ws);
    const wi = windInfo(wd);
    const bftColors = ['#7bb8d8','#7bb8d8','#44cc88','#44cc88','#ffcc44','#ffcc44','#ff8c00','#ff8c00','#ff5533','#ff5533','#ff3366','#ff3366','#ff3366'];
    return { ws, wd, wg, wh, swh, sst, temp, code, prec, b, wi, bftColor: bftColors[b[0]] };
  })() : null;

  const matchedSpot = useMemo<SpotConfig | null>(() => {
    if (!settings.spots?.length) return null;
    if (lat !== null && lon !== null) {
      let nearest: SpotConfig | null = null;
      let nearestD = Infinity;
      for (const s of settings.spots) {
        if (s.lat == null || s.lon == null) continue;
        const d = (s.lat - lat) ** 2 + (s.lon - lon) ** 2;
        if (d < nearestD) { nearestD = d; nearest = s; }
      }
      if (nearest && nearestD < 0.0081) return nearest;
    }
    if (!name) return null;
    const accentRx = new RegExp('[̀-ͯ]', 'g');
    const strip = (s: string) => s.toLowerCase().normalize('NFD').replace(accentRx, '').trim();
    const firstToken = (s: string) => strip(s).split(',')[0].split(' ')[0];
    const nameToken = firstToken(name);
    const normName = strip(name);
    return settings.spots.find(s => {
      if (!s.location) return false;
      if (firstToken(s.location) === nameToken) return true;
      const normLoc = strip(s.location);
      return normName.includes(normLoc) || normLoc.includes(normName);
    }) ?? null;
  }, [lat, lon, name, settings.spots]);

  const liveStation = useMemo(
    () => (lat !== null && lon !== null ? nearestStation(live.stations, lat, lon) : null),
    [live.stations, lat, lon],
  );
  const nowTick = useNow();
  const featuredStation = useMemo(() => live.stations.find(s => s.is_featured) ?? null, [live.stations]);
  const featuredOnline = featuredStation ? isFresh(live.latest[featuredStation.id], nowTick) : false;
  const stationHistory = useStationHistory(liveStation?.id ?? null);
  const stationDay = useStationDayStats(liveStation?.id ?? null);
  const forecastPoints = useMemo<ForecastPoint[]>(() => {
    if (!h) return [];
    const pts: ForecastPoint[] = [];
    for (let i = 0; i < h.time.length; i++) {
      // Open-Meteo times have no zone: they are the spot's local time
      const t = new Date(h.time[i]).getTime();
      const kmh = h.wind_speed_10m[i];
      if (Number.isFinite(t) && kmh != null) pts.push({ t, kmh });
    }
    return pts.sort((a, b) => a.t - b.t);
  }, [h]);
  // The top cards show "now": real station data replaces the forecast only when the
  // spot has a fresh reading, today is selected and no other hour was picked
  const liveReading = liveStation ? live.latest[liveStation.id] : undefined;
  const real = isFresh(liveReading, nowTick) && date === today && selI === undefined ? liveReading : null;
  const top = cardData ? (() => {
    if (!real) return { ...cardData, gustKmh: h?.wind_gusts_10m[refI] ?? null, isReal: false, humidity: null, uv: null };
    const ws = knToKmh(real.wind_speed_kn ?? 0);
    const wg = real.wind_gust_kn !== null ? knToKmh(real.wind_gust_kn) : ws;
    return {
      ...cardData,
      ws, wg,
      wd: real.wind_dir_deg ?? cardData.wd,
      temp: real.temp_c ?? cardData.temp,
      prec: real.rain_rate_mm ?? cardData.prec,
      gustKmh: wg,
      isReal: true,
      humidity: real.humidity,
      uv: real.uv_index,
    };
  })() : null;
  const dayTop = real ? dayMax(stationHistory, stationDay, startOfLocalDay(nowTick)) : null;
  const dirStabTop = real ? directionStability(stationHistory, nowTick) : null;

  const isBigDay = useMemo(() => {
    const hourly = wx?.hourly;
    if (!hourly) return false;
    const dayIdxsAll: number[] = [];
    for (let i = 0; i < hourly.time.length; i++) {
      if (hourly.time[i].slice(0, 10) === today) dayIdxsAll.push(i);
    }
    if (dayIdxsAll.length < 2) return false;
    const thresholdKn = matchedSpot?.minWindKn ?? settings.minWindKn;
    const thresholdKmh = thresholdKn * 1.852;
    const neededSlots = 2;
    let streak = 0;
    for (const idx of dayIdxsAll) {
      if ((hourly.wind_speed_10m[idx] || 0) >= thresholdKmh) {
        if (++streak >= neededSlots) return true;
      } else { streak = 0; }
    }
    return false;
  }, [wx, today, matchedSpot, settings.minWindKn]);

  const dateInput = (
    <input
      type="date"
      value={date}
      min={minDate}
      max={maxDate}
      onChange={e => { setSelectedTime(null); handleDateChange(e.target.value); }}
      aria-label={t('index.dateLabel')}
      className="h-[42px] w-[132px] rounded-lg border border-border bg-secondary px-2 font-mono text-[0.78rem] text-foreground outline-none focus:border-primary sm:w-auto sm:px-2.5"
    />
  );

  return (
    <div className="relative z-[1] min-h-screen">
      {/* Top progress bar: loading no longer blocks the page (header and search stay usable) */}
      <AnimatePresence>
        {loading && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="progressbar"
            aria-label={loadingText}
            className="fixed inset-x-0 top-0 z-[200] h-0.5 overflow-hidden bg-primary/20"
          >
            <div className="h-full w-1/3 animate-loadbar bg-primary" />
          </m.div>
        )}
      </AnimatePresence>

      <HomeHeader
        name={name} lat={lat} lon={lon}
        favKey={favKey} onFavChanged={refreshFavorites}
        onSelect={doSearch}
        dateInput={dateInput}
        settings={settings} onSettingsChange={setSettings}
        onShareWhatsapp={wx ? () => setWhatsappModalOpen(true) : undefined}
      />

      {/* Main */}
      <main
        aria-busy={loading}
        className={`relative z-[1] mx-auto max-w-[1300px] px-3 py-4 transition-opacity duration-200 sm:py-6 md:px-5 ${loading && wx ? 'opacity-60' : ''}`}
      >
        <LocationBar
          name={name} lat={lat} lon={lon}
          isFav={isFav} onToggleFav={handleToggleFav}
          hasForecast={!!wx}
          featuredStation={featuredStation} featuredOnline={featuredOnline}
          isBigDay={isBigDay} bigDaySpot={matchedSpot?.name}
        />

        {error && (
          <div role="alert" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <span className="min-w-0 flex-1">⚠️ {error}</span>
            {lat !== null && lon !== null && (
              <button
                onClick={() => handleDateChange(date)}
                className="rounded-md border border-destructive/40 px-3 py-1.5 text-xs font-bold hover:bg-destructive/10"
              >
                {t('index.errors.retry')}
              </button>
            )}
          </div>
        )}

        <div data-tour="spots"><FavoritesPanel
          favorites={favorites}
          thresholdKn={settings.minWindKn}
          fromHour={settings.gridFromHour}
          toHour={settings.gridToHour}
          currentLat={lat}
          currentLon={lon}
          onSelect={doSearch}
          live={live}
        /></div>

        <CurrentConditions
          wx={wx} wxDetail={wxDetail} mar={mar}
          loading={loading} loadingText={loadingText}
          top={top} marine={cardData}
          dayMinKmh={h && allDayIdxs.length ? Math.min(...allDayIdxs.map(i => h.wind_speed_10m[i] || 0)) : null}
          dayTop={dayTop} dirStability={dirStabTop}
          liveStation={liveStation} stationHistory={stationHistory}
          selectedTime={selI !== undefined ? selectedTime : null} onSelectTime={handleSelectTime}
        />

        <HourlyForecast
          date={date} bestWindow={bestWindow} minWindKn={settings.minWindKn}
          wxDetailCoversDate={wxDetailCoversDate}
          tableResolution={tableResolution} setTableResolution={setTableResolution}
          h={h} dayIdxs={dayIdxs} markRow={markRow} marVal={marVal}
          onSelectTime={handleSelectTime}
        />

        {liveStation && (
          <>
          <div data-tour="station"><LiveStationCard
            station={liveStation}
            latest={live.latest[liveStation.id]}
            history={stationHistory}
            dayStats={stationDay}
            forecast={forecastPoints}
            forecastKmh={h && date === today && curRow >= 0 ? (h.wind_speed_10m[dayIdxs[curRow]] ?? null) : null}
          /></div>
          <StationHistoryCard station={liveStation} />
          <StationStatsCard station={liveStation} />
          </>
        )}

        {/* Charts */}
        {wx && (
          <>
            <div data-tour="charts"><SectionTitle>{t('index.chartsTitle')}</SectionTitle></div>
            <div className="mb-6 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <WindCharts wx={wx} mar={mar} wxDetail={wxDetail} />
              {lat !== null && lon !== null && (
                <WindCompareChart lat={lat} lon={lon} wxDetail={wxDetail} />
              )}
            </div>
          </>
        )}

        <div className="pb-4 text-center text-[0.6rem] tracking-wider text-muted-foreground sm:text-[0.65rem]">
          {t('index.dataSource')}
          {apiUpdateTime && <span className="ml-2">· 🕐 {apiUpdateTime}</span>}
        </div>
      </main>
      <LegalFooter />

      {wx && (
        <WhatsAppShareModal
          open={whatsappModalOpen}
          onOpenChange={setWhatsappModalOpen}
          wx={wx}
          mar={mar}
          name={name}
          date={date}
          dayIdxs={allSeamlessDayIdxs}
          whatsappNumber={whatsappNumber}
        />
      )}
    </div>
  );
}
