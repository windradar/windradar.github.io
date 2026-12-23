import { m } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { windInfo, windIndex } from '@/lib/weather-helpers';
import { useWindUnit, windFromKmh, formatWind, WIND_UNIT_LABEL } from '@/lib/wind-units';

export function WindWidget({ ws, wd, wg, wsMin, color, extra }: {
  ws: number; wd: number; wg: number; wsMin: number | null; color: string; extra?: string | null;
}) {
  const { t } = useTranslation();
  const unit = useWindUnit();
  const unitLabel = WIND_UNIT_LABEL[unit];
  const avg = formatWind(windFromKmh(ws, unit), unit);
  const gust = formatWind(windFromKmh(wg, unit), unit);
  const min = wsMin !== null ? formatWind(windFromKmh(wsMin, unit), unit) : null;
  return (
    <m.div data-tour="wind"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative flex flex-col justify-center overflow-hidden rounded-lg border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/50 sm:p-5"
    >
      <div className="absolute left-0 right-0 top-0 h-0.5 bg-gradient-to-r from-primary to-transparent opacity-30" />
      <div className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">{t('index.windCard')}</div>
      <div className="flex items-end gap-3 sm:gap-5">
        <div>
          <div className="mb-0.5 text-xs uppercase tracking-wide text-muted-foreground/60">{t('index.windLabel')}</div>
          <div className="font-display text-3xl font-bold leading-none sm:text-4xl lg:text-5xl" style={{ color }}>
            {avg}<span className="ml-0.5 text-sm font-normal text-muted-foreground sm:text-base"> {unitLabel}</span>
          </div>
        </div>
        <span className="mb-1.5 text-xl text-muted-foreground/40">·</span>
        <div>
          <div className="mb-0.5 text-xs uppercase tracking-wide text-muted-foreground/60">{t('station.gust')}</div>
          <div className="font-display text-3xl font-bold leading-none sm:text-4xl lg:text-5xl" style={{ color }}>
            {gust}<span className="ml-0.5 text-sm font-normal text-muted-foreground sm:text-base"> {unitLabel}</span>
          </div>
        </div>
      </div>
      <div className="mt-2 text-sm text-muted-foreground">
        {t('index.directionLabel')}: <span className="font-mono text-foreground">{windInfo(wd).short} · {t(`wind.names.${windIndex(wd)}`)}</span>
      </div>
      {(min !== null || extra) && (
        <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground sm:text-sm">
          {min !== null && <span>↓ {min} {unitLabel}</span>}
          {extra && <span>{extra}</span>}
        </div>
      )}
    </m.div>
  );
}
