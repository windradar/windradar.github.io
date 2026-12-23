import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type WeatherData, type MarineData,
  localDateStr, addToSearchHistory, setLastSearch, normalizeArome, preferWind100,
} from '@/lib/weather-helpers';

function isAbortError(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError';
}

// i18n key for a user-facing message; the raw error goes to the console
function fetchErrorKey(e: unknown, isPastDate: boolean): string {
  console.error('Forecast error:', e);
  if (!navigator.onLine || e instanceof TypeError) return 'index.errors.offline';
  const status = Number(/^HTTP (\d+)/.exec(e instanceof Error ? e.message : '')?.[1]);
  if (status === 429) return 'index.errors.tooMany';
  if (status >= 500) return 'index.errors.server';
  // Open-Meteo answers 400 (or error:true) when the archive has no data for that day yet
  if (isPastDate) return 'index.errors.noArchive';
  return 'index.errors.generic';
}

/** Forecast and sea data of the chosen spot and day */
export function useSpotForecast() {
  const { t } = useTranslation();
  const [lat, setLat] = useState<number | null>(null);
  const [lon, setLon] = useState<number | null>(null);
  const [name, setName] = useState('WindFlowRadar');
  const [date, setDate] = useState(localDateStr(new Date()));
  const [wx, setWx] = useState<WeatherData | null>(null);
  const [wxDetail, setWxDetail] = useState<WeatherData | null>(null);
  const [mar, setMar] = useState<MarineData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [error, setError] = useState('');
  const [apiUpdateTime, setApiUpdateTime] = useState<string | null>(null);
  // Slot picked in the week chart or the hourly table; null = follow the current time
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  // A slower earlier request (another spot or date) must not overwrite the latest one
  const fetchAbortRef = useRef<AbortController | null>(null);
  // What is on screen once a fetch completes; null while one is in flight
  const loadedRef = useRef<{ lat: number; lon: number; forecast: boolean; day: string } | null>(null);

  const fetchWeather = useCallback(async (latitude: number, longitude: number, selectedDate?: string) => {
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    const { signal } = controller;
    loadedRef.current = null;

    setLoadingText(t('index.loadingText'));
    const targetDate = selectedDate || localDateStr(new Date());
    const isPast = targetDate < localDateStr(new Date());

    if (isPast) {
      setWxDetail(null);
      const wxUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${latitude}&longitude=${longitude}&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,wind_speed_100m,wind_direction_100m,precipitation,weathercode,cloud_cover&wind_speed_unit=kmh&timezone=auto&start_date=${targetDate}&end_date=${targetDate}`;
      const marUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${latitude}&longitude=${longitude}&hourly=wave_height,wave_direction,swell_wave_height,sea_surface_temperature&timezone=auto&start_date=${targetDate}&end_date=${targetDate}`;
      const [wxRes, marRes] = await Promise.all([
        fetch(wxUrl, { signal }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
        fetch(marUrl, { signal }).then(r => r.ok ? r.json() : null).catch(() => null),
      ]);
      if (signal.aborted) return;
      if (wxRes.error) throw new Error(wxRes.reason || 'Forecast API error');
      setApiUpdateTime(wxRes.generationtime_ms ? t('index.generatedIn', { ms: wxRes.generationtime_ms.toFixed(0) }) : null);
      setWx(preferWind100(wxRes));
      setMar(marRes);
    } else {
      // AROME HD 1.3 km 15 min (fallo silencioso) + seamless 7 días + marine
      const aromeUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&minutely_15=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,wind_speed_100m,wind_direction_100m,precipitation,weather_code&models=meteofrance_arome_france_hd&forecast_days=2&wind_speed_unit=kmh&timezone=auto`;
      const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,wind_speed_100m,wind_direction_100m,precipitation,weathercode,cloud_cover&wind_speed_unit=kmh&timezone=auto&forecast_days=7`;
      const marUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${latitude}&longitude=${longitude}&hourly=wave_height,wave_direction,swell_wave_height,sea_surface_temperature&timezone=auto&forecast_days=7`;
      const [aromeRaw, wxRes, marRes] = await Promise.all([
        fetch(aromeUrl, { signal }).then(r => r.ok ? r.json() : null).catch(() => null),
        fetch(wxUrl, { signal }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
        fetch(marUrl, { signal }).then(r => r.ok ? r.json() : null).catch(() => null),
      ]);
      if (signal.aborted) return;
      let detail: ReturnType<typeof normalizeArome> | null = null;
      try {
        detail = aromeRaw && !aromeRaw.error ? preferWind100(normalizeArome(aromeRaw)) : null;
      } catch {
        detail = null;
      }
      setWxDetail(detail);
      if (wxRes.error) throw new Error(wxRes.reason || 'Forecast API error');
      setApiUpdateTime(wxRes.generationtime_ms ? t('index.generatedIn', { ms: wxRes.generationtime_ms.toFixed(0) }) : null);
      setWx(preferWind100(wxRes));
      setMar(marRes);
    }

    loadedRef.current = { lat: latitude, lon: longitude, forecast: !isPast, day: localDateStr(new Date()) };
    setLoading(false);
  }, [t]);

  const doSearch = useCallback(async (searchName: string, searchLat: number, searchLon: number) => {
    setError('');
    setSelectedTime(null);
    setLoading(true);
    setWx(null);
    setWxDetail(null);
    try {
      setLat(searchLat);
      setLon(searchLon);
      setName(searchName);
      addToSearchHistory({ name: searchName, lat: searchLat, lon: searchLon });
      setLastSearch({ name: searchName, lat: searchLat, lon: searchLon });
      await fetchWeather(searchLat, searchLon, date);
    } catch (e) {
      if (isAbortError(e)) return;
      setLoading(false);
      setError(t(fetchErrorKey(e, date < localDateStr(new Date()))));
    }
  }, [fetchWeather, date, t]);

  // Reload data when date changes and we have coordinates
  const handleDateChange = useCallback(async (newDate: string) => {
    setDate(newDate);
    // The 7-day forecast loaded today already covers every non-past date
    const loaded = loadedRef.current;
    const todayStr = localDateStr(new Date());
    if (newDate >= todayStr && loaded?.forecast && loaded.day === todayStr && loaded.lat === lat && loaded.lon === lon) {
      return;
    }
    if (lat !== null && lon !== null) {
      setError('');
      setLoading(true);
      try {
        await fetchWeather(lat, lon, newDate);
      } catch (e) {
        if (isAbortError(e)) return;
        setLoading(false);
        setError(t(fetchErrorKey(e, newDate < localDateStr(new Date()))));
      }
    }
  }, [lat, lon, fetchWeather, t]);

  useEffect(() => () => fetchAbortRef.current?.abort(), []);

  return {
    lat, lon, name, date, wx, wxDetail, mar, loading, loadingText, error, apiUpdateTime,
    selectedTime, setSelectedTime, doSearch, handleDateChange,
  };
}
