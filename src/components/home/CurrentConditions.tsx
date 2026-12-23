import { m } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { WindVane } from '@/components/WindVane';
import { RecommendedGearCard } from '@/components/RecommendedGearCard';
import { WeekForecastChart } from '@/components/WeekForecastChart';
import { StationWindChart } from '@/components/lazy-charts';
import { SectionTitle } from './SectionTitle';
import { WindWidget } from './WindWidget';
import { SeaSkyCard } from './SeaSkyCard';
import { safeNum, windColor, type WeatherData, type MarineData } from '@/lib/weather-helpers';
import { useWindUnit, windFromKmh, formatWind, WIND_UNIT_LABEL } from '@/lib/wind-units';
import { knToKmh, type Station, type StationReading } from '@/lib/stations';
import type { DayStats, directionStability } from '@/lib/station-stats';

/** Values of the top cards: the forecast, or the station's reading when it is live */
export interface CurrentValues {
  ws: number;
  wd: number;
  wg: number;
  temp: number;
  prec: number;
  gustKmh: number | null;
  isReal: boolean;
  humidity: number | null;
  uv: number | null;
}

interface Props {
  wx: WeatherData | null;
  wxDetail: WeatherData | null;
  mar: MarineData | null;
  loading: boolean;
  loadingText: string;
  top: CurrentValues | null;
  marine: { wh: number; swh: number | null; sst: number | null; code: number } | null;
  dayMinKmh: number | null;
  dayTop: DayStats | null;
  dirStability: ReturnType<typeof directionStability>;
  liveStation: Station | null;
  stationHistory: StationReading[];
  selectedTime: string | null;
  onSelectTime: (time: string) => void;
}

export function CurrentConditions({ wx, wxDetail, mar, loading, loadingText, top, marine: cardData, dayMinKmh, dayTop, dirStability: dirStabTop, liveStation, stationHistory, selectedTime, onSelectTime }: Props) {
  const { t } = useTranslation();
  const unit = useWindUnit();
  const unitLabel = WIND_UNIT_LABEL[unit];
  const fmtWind = (kmh: number) => formatWind(windFromKmh(kmh, unit), unit);
  return (
    <>
      <SectionTitle>{t('index.conditionsTitle')}</SectionTitle>

      {!wx && loading ? (
        <div className="mb-6 flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-card p-10">
          <div className="h-9 w-9 rounded-full border-[3px] border-border border-t-primary animate-spin" />
          <div className="text-xs tracking-widest text-muted-foreground">{loadingText}</div>
        </div>
      ) : !wx ? (
        <div className="mb-6 space-y-3">
          <div className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground sm:p-8">
            {t('index.searchPrompt')}
          </div>
          <div className="rounded-lg border border-border/40 bg-card/40 px-4 py-3">
            <p className="mb-2.5 text-xs leading-relaxed text-muted-foreground">{t('index.appDesc')}</p>
            <ul className="grid grid-cols-2 gap-1.5 text-[0.68rem] text-muted-foreground/70 sm:grid-cols-4">
              {[t('index.featureWind'), t('index.featureForecast'), t('index.featureWave'), t('index.featureShare')].map(f => (
                <li key={f} className="flex items-center gap-1.5">
                  <span className="h-1 w-1 shrink-0 rounded-full bg-primary/50" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : top && cardData && (
        <>
        {top.isReal && liveStation && (
          <div className="mb-2 flex items-center gap-2 text-[0.7rem] text-muted-foreground">
            <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#44cc88]" aria-hidden />
            <span className="font-bold uppercase tracking-wider text-[#44cc88]">{t('station.live')}</span>
            <span>{t('station.realBanner', { name: liveStation.name })}</span>
          </div>
        )}
        <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-4">
          <div data-tour="vane" className="col-span-2 sm:col-span-1 lg:row-span-2">
            <WindVane
              direction={top.wd}
              color={windColor(top.ws)}
              seaBearing={top.isReal && liveStation ? liveStation.sea_bearing : undefined}
              wobbleDeg={top.isReal && dirStabTop ? Math.min(20, dirStabTop.sdDeg) : 0}
            />
          </div>
          <WindWidget
            ws={top.ws} wd={top.wd} wg={top.wg}
            wsMin={top.isReal ? null : dayMinKmh}
            extra={dayTop?.windKn != null ? `${t('station.maxShort')} ${fmtWind(knToKmh(dayTop.windKn))} ${unitLabel}` : null}
            color={windColor(top.ws)}
          />
          <RecommendedGearCard windKmh={top.ws} gustKmh={top.gustKmh} />
          <SeaSkyCard
            waveM={cardData.wh} swellM={cardData.swh} code={cardData.code}
            uv={top.uv} precip={top.prec} isReal={top.isReal}
          />
          <m.div data-tour="temp"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="relative col-span-2 flex flex-col justify-center overflow-hidden rounded-lg border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/50 sm:col-span-1 sm:p-5"
          >
            <div className="absolute left-0 right-0 top-0 h-0.5 bg-gradient-to-r from-primary to-transparent opacity-30" />
            <div className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">{t('index.tempCard')}</div>
            <div className="flex items-end gap-3 sm:gap-5">
              <div>
                <div className="mb-0.5 text-xs uppercase tracking-wide text-muted-foreground/60">{t('index.air')}</div>
                <div className="font-display text-3xl font-bold leading-none sm:text-4xl lg:text-5xl">
                  {safeNum(top.temp, 1)}<span className="ml-0.5 text-sm font-normal text-muted-foreground sm:text-base"> °C</span>
                </div>
              </div>
              {cardData.sst !== null && (
                <>
                  <span className="mb-1.5 text-xl text-muted-foreground/40">·</span>
                  <div>
                    <div className="mb-0.5 text-xs uppercase tracking-wide text-muted-foreground/60">{t('index.water')}</div>
                    <div className="font-display text-3xl font-bold leading-none sm:text-4xl lg:text-5xl" style={{ color: '#4dd9ff' }}>
                      {safeNum(cardData.sst, 1)}<span className="ml-0.5 text-sm font-normal text-muted-foreground sm:text-base"> °C</span>
                    </div>
                  </div>
                </>
              )}
            </div>
            {top.humidity !== null && (
              <div className="mt-2 text-sm text-muted-foreground">
                {t('station.humidity')} <span className="font-mono text-foreground">{Math.round(top.humidity)} %</span>
              </div>
            )}
          </m.div>
          {liveStation && (
            <div data-tour="chart" className="relative col-span-2 flex min-h-[140px] min-w-0 flex-col justify-center overflow-hidden rounded-lg border border-border bg-card p-4 sm:col-span-1 lg:col-span-2">
              <div className="absolute left-0 right-0 top-0 h-0.5 bg-gradient-to-r from-primary to-transparent opacity-30" />
              <div className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">{t('index.windChartCard')}</div>
              {stationHistory.filter(r => r.wind_speed_kn !== null).length > 1
                ? <StationWindChart history={stationHistory} aspectRatio={3} />
                : <div className="text-sm text-muted-foreground">{t('station.statsNoData')}</div>}
            </div>
          )}
          <div data-tour="week" className="col-span-2 sm:col-span-3 lg:col-span-4">
            <WeekForecastChart wx={wx} mar={mar} wxDetail={wxDetail} selectedTime={selectedTime} onSelectTime={onSelectTime} />
          </div>
        </div>
        </>
      )}
    </>
  );
}
