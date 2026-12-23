import { m } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { waveColor, WX_ICON } from '@/lib/weather-helpers';

export function SeaSkyCard({ waveM, swellM, code, uv, precip, isReal }: {
  waveM: number | null; swellM: number | null; code: number; uv: number | null; precip: number; isReal: boolean;
}) {
  const { t } = useTranslation();
  const label = 'mb-0.5 text-xs uppercase tracking-wide text-muted-foreground/60';
  const value = 'font-display text-3xl font-bold leading-none';
  const unit = 'ml-0.5 text-sm font-normal text-muted-foreground';
  return (
    <m.div data-tour="sea"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative col-span-2 flex flex-col justify-center overflow-hidden rounded-lg border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/50 sm:col-span-1 sm:p-5"
    >
      <div className="absolute left-0 right-0 top-0 h-0.5 bg-gradient-to-r from-primary to-transparent opacity-30" />
      <div className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">{t('index.seaSkyCard')}</div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className={label}>{t('index.waveShort')}</div>
          <div className={value} style={{ color: waveColor(waveM) }}>
            {waveM ? waveM.toFixed(1) : '—'}<span className={unit}> m</span>
          </div>
        </div>
        <div>
          <div className={label}>{t('index.skyShort')}</div>
          <div className={value} role="img" aria-label={t(`wmo.${code}`)}>{WX_ICON[code] || '🌡️'}</div>
        </div>
        <div>
          <div className={label}>{t('index.rainShort')}</div>
          <div className={value}>
            {precip.toFixed(1)}<span className={unit}> {isReal ? 'mm/h' : 'mm'}</span>
          </div>
        </div>
      </div>
      <div className="mt-2 text-sm text-muted-foreground">
        {t(`wmo.${code}`)}{uv !== null && ` · UV ${uv.toFixed(0)}`}
      </div>
      <div className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
        {t('index.swell', { value: swellM !== null ? swellM.toFixed(1) + ' m' : '—' })}
        {' · '}{t('index.rainShort')}: {isReal ? t('station.rainNow') : t('index.lastHour').toLowerCase()}
      </div>
    </m.div>
  );
}
