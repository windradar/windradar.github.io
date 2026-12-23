import { useTranslation } from 'react-i18next';
import { SectionTitle } from './SectionTitle';
import {
  type WeatherData, type MarineData,
  windInfo, windIndex, bft, windColor, waveColor, dirArrow, kmhToKnots, WX_ICON, safeNum, humanDate, LANG_LOCALE,
} from '@/lib/weather-helpers';
import { windRowStyle } from '@/lib/wind-row-color';
import { useWindUnit, windFromKmh, formatWind, WIND_UNIT_LABEL } from '@/lib/wind-units';
import type { DayWindow } from '@/lib/best-window';

export type TableResolution = '1h' | '30min' | '15min';

interface Props {
  date: string;
  bestWindow: DayWindow | null;
  minWindKn: number;
  wxDetailCoversDate: boolean;
  tableResolution: TableResolution;
  setTableResolution: (resolution: TableResolution) => void;
  h: WeatherData['hourly'] | undefined;
  dayIdxs: number[];
  markRow: number;
  marVal: (key: keyof MarineData['hourly'], i: number) => number | null;
  onSelectTime: (time: string) => void;
}

// "14:00" → "14", "14:30" → "14:30"
function shortHour(hhmm: string): string {
  const h = String(Number(hhmm.slice(0, 2)));
  return hhmm.slice(3) === '00' ? h : `${h}:${hhmm.slice(3)}`;
}

export function HourlyForecast({ date, bestWindow, minWindKn, wxDetailCoversDate, tableResolution, setTableResolution, h, dayIdxs, markRow, marVal, onSelectTime }: Props) {
  const { t, i18n } = useTranslation();
  const langLocale = LANG_LOCALE[i18n.language] || 'es-ES';
  const unit = useWindUnit();
  const unitLabel = WIND_UNIT_LABEL[unit];
  const fmtWind = (kmh: number) => formatWind(windFromKmh(kmh, unit), unit);
  return (
    <>
      {/* Table */}
      <div data-tour="table"><SectionTitle>{t('index.hourlyTitle')} — {humanDate(date, langLocale)}</SectionTitle></div>
      {bestWindow && (
        <div
          className={`mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3.5 py-2.5 text-sm ${
            bestWindow.kind === 'window' ? 'border-[#44cc88]/50 bg-[#44cc88]/10' : 'border-border bg-card'
          }`}
        >
          <span className="text-[0.62rem] font-bold uppercase tracking-widest text-muted-foreground">
            {bestWindow.kind === 'window' ? t('index.bestWindow') : t('index.bestWindowNone', { kn: minWindKn })}
          </span>
          {bestWindow.kind === 'window' ? (
            <span className="font-semibold text-foreground">
              {t('index.bestWindowRange', {
                from: shortHour(bestWindow.start),
                to: shortHour(bestWindow.end),
              })}
              {' · '}
              <span style={{ color: windColor(bestWindow.maxKmh) }}>
                {fmtWind(bestWindow.minKmh) === fmtWind(bestWindow.maxKmh)
                  ? fmtWind(bestWindow.maxKmh)
                  : `${fmtWind(bestWindow.minKmh)}–${fmtWind(bestWindow.maxKmh)}`} {unitLabel}
              </span>
              {' '}{t('index.bestWindowFrom', { dir: windInfo(bestWindow.dirDeg).short })}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {t('index.bestWindowGust', { gust: fmtWind(bestWindow.gustKmh), unit: unitLabel })}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">
              {t('index.bestWindowMax', { speed: fmtWind(bestWindow.maxKmh), unit: unitLabel, hour: shortHour(bestWindow.maxAt) })}
            </span>
          )}
        </div>
      )}
      {wxDetailCoversDate && (
        <div role="group" aria-labelledby="table-resolution-label" className="mb-2.5 flex items-center gap-1">
          <span id="table-resolution-label" className="text-[0.62rem] uppercase tracking-widest text-muted-foreground mr-1">{t('index.interval')}</span>
          {(['1h', '30min', '15min'] as const).map(r => (
            <button
              key={r}
              onClick={() => setTableResolution(r)}
              aria-pressed={tableResolution === r}
              className={`min-h-[34px] rounded-md border px-3 py-1.5 font-mono text-[0.72rem] transition-colors ${tableResolution === r ? 'border-primary bg-primary/10 text-primary font-bold' : 'border-border bg-secondary text-muted-foreground hover:border-primary/40'}`}
            >
              {r}
            </button>
          ))}
          <span className="ml-1.5 rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[0.62rem] uppercase tracking-widest text-primary">AROME HD</span>
        </div>
      )}

      {/* Desktop table */}
      <div className="mb-6 hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full min-w-[850px] border-collapse font-mono text-[0.88rem]">
          <thead>
            <tr className="bg-secondary">
              {[t('index.tableHour'),t('index.tableAir'),t('index.tableWater'),t('index.tableWind100', { unit: unitLabel }),t('index.tableGust', { unit: unitLabel }),t('index.tableDir'),t('index.tableName'),t('index.tableWave'),t('index.tableWaveDir'),t('index.tableWeather'),t('index.tablePrecip'),t('index.tableBft')].map(th => (
                <th key={th} className="whitespace-nowrap border-b border-border px-2.5 py-2.5 text-center text-[0.6rem] font-medium uppercase tracking-widest text-muted-foreground">{th}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!h || dayIdxs.length === 0 ? (
              <tr><td colSpan={12} className="py-7 text-center text-sm text-muted-foreground">{t('index.noDataTable')}</td></tr>
            ) : dayIdxs.map((idx, ri) => {
              const ws = h.wind_speed_10m[idx] || 0;
              const wd = h.wind_direction_10m[idx] || 0;
              const wg = h.wind_gusts_10m[idx] || 0;
              const wh = marVal('wave_height', idx) || 0;
              const wd2 = marVal('wave_direction', idx);
              const sst = marVal('sea_surface_temperature', idx);
              const temp = h.temperature_2m[idx];
              const code = h.weathercode[idx] || 0;
              const prec = h.precipitation[idx] || 0;
              const b = bft(ws);
              const wi = windInfo(wd);
              const wdir2 = wd2 !== null ? windInfo(wd2).short : '—';
              const hour = h.time[idx].slice(11, 16);
              const isCur = ri === markRow;

              const knots = Math.round(kmhToKnots(ws));
              const rowStyle = windRowStyle(knots, minWindKn);

              return (
                <tr key={idx} onClick={() => onSelectTime(h.time[idx])} style={rowStyle.backgroundColor ? { backgroundColor: rowStyle.backgroundColor } : undefined} className={`cursor-pointer border-b border-border/40 transition-colors ${!rowStyle.backgroundColor ? 'hover:bg-primary/[0.03]' : ''} ${isCur ? 'ring-1 ring-primary' : ''}`}>
                  <td className={`py-2.5 pl-3.5 text-left ${isCur ? 'border-l-2 border-primary' : ''}`} style={rowStyle.color ? { color: rowStyle.color } : undefined}>{isCur ? '▶ ' : ''}{hour}</td>
                  <td className="text-center" style={{ color: rowStyle.color || undefined }}>{safeNum(temp, 1)}°</td>
                  <td className="text-center font-medium" style={{ color: rowStyle.color || '#0ea5e9' }}>{safeNum(sst, 1)}°</td>
                  <td className="text-center font-bold text-[0.95rem]" style={{ color: rowStyle.color || windColor(ws) }}>{fmtWind(ws)}</td>
                  <td className="text-center font-semibold" style={{ color: rowStyle.color || windColor(wg) }}>{fmtWind(wg)}</td>
                  <td className="text-center" style={rowStyle.color ? { color: rowStyle.color } : undefined}>{dirArrow(wd)} {wi.short} <span className="text-[0.72rem]">{Math.round(wd)}°</span></td>
                  <td className="text-center" style={{ color: rowStyle.color || windColor(ws) }}>{t(`wind.names.${windIndex(wd)}`)}</td>
                  <td className="text-center font-medium" style={{ color: rowStyle.color || waveColor(wh) }}>{wh ? wh.toFixed(1) + 'm' : '—'}</td>
                  <td className="text-center" style={rowStyle.color ? { color: rowStyle.color } : undefined}>{wdir2}</td>
                  <td className="text-center" style={rowStyle.color ? { color: rowStyle.color } : undefined}>{WX_ICON[code] || ''} <span className="text-[0.75rem]">{t(`wmo.${code}`)}</span></td>
                  <td className="text-center" style={{ color: rowStyle.color || (prec > 0.5 ? '#4dd9ff' : undefined) }}>{prec.toFixed(1)}</td>
                  <td className="text-center" style={rowStyle.color ? { color: rowStyle.color } : undefined}><span className="font-bold">{b[0]}</span> <span className="text-[0.75rem]">{t(`bft.${b[0]}`)}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile hourly cards */}
      <div className="mb-6 space-y-2 md:hidden">
        {!h || dayIdxs.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">{t('index.noDataShort')}</div>
        ) : dayIdxs.map((idx, ri) => {
          const ws = h.wind_speed_10m[idx] || 0;
          const wd = h.wind_direction_10m[idx] || 0;
          const wg = h.wind_gusts_10m[idx] || 0;
          const wh = marVal('wave_height', idx) || 0;
          const sst = marVal('sea_surface_temperature', idx);
          const temp = h.temperature_2m[idx];
          const code = h.weathercode[idx] || 0;
          const prec = h.precipitation[idx] || 0;
          const b = bft(ws);
          const wi = windInfo(wd);
          const hour = h.time[idx].slice(11, 16);
          const isCur = ri === markRow;
          const mobileKnots = Math.round(kmhToKnots(ws));
          const mobileRowStyle = windRowStyle(mobileKnots, minWindKn);

          return (
            <div key={idx} onClick={() => onSelectTime(h.time[idx])} className={`cursor-pointer rounded-lg border p-3 ${isCur ? 'border-primary/50' : 'border-border'}`} style={{ backgroundColor: mobileRowStyle.backgroundColor || undefined, color: mobileRowStyle.color || undefined }}>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-sm font-bold text-foreground">{isCur ? '▶ ' : ''}{hour}</span>
                <span className="text-lg">{WX_ICON[code] || ''}</span>
              </div>
              <div className="grid grid-cols-3 gap-x-3 gap-y-2 text-[0.82rem]">
                <div>
                  <span className="text-muted-foreground text-[0.7rem]">💨 </span>
                  <span className="font-bold text-[0.9rem]" style={{ color: windColor(ws) }}>{fmtWind(ws)} {unitLabel}</span>
                </div>
                <div>
                  <span className="text-muted-foreground text-[0.7rem]">⚡ </span>
                  <span className="font-semibold text-[0.9rem]" style={{ color: windColor(wg) }}>{fmtWind(wg)} {unitLabel}</span>
                </div>
                <div>
                  <span className="text-muted-foreground text-[0.7rem]">🧭 </span>
                  <span className="font-medium">{dirArrow(wd)} {wi.short}</span>
                </div>
                <div>
                  <span className="text-muted-foreground text-[0.7rem]">🌊 </span>
                  <span className="font-medium" style={{ color: waveColor(wh) }}>{wh ? wh.toFixed(1) + 'm' : '—'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground text-[0.7rem]">🌡️ </span>
                  <span>{safeNum(temp, 1)}°</span>
                  {sst !== null && <span className="font-medium" style={{ color: '#0ea5e9' }}> / {safeNum(sst, 1)}°</span>}
                </div>
                <div>
                  <span className="font-bold" style={{ color: windColor(ws) }}>BFT {b[0]}</span>
                  {prec > 0 && <span className="text-muted-foreground"> · ☔{prec.toFixed(1)}</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
