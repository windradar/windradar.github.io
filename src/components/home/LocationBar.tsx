import { m } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Radio, Star } from 'lucide-react';
import type { Station } from '@/lib/stations';
import logoFlow from '@/assets/logo-flow.png';

interface Props {
  name: string;
  lat: number | null;
  lon: number | null;
  isFav: boolean;
  onToggleFav: () => void;
  hasForecast: boolean;
  featuredStation: Station | null;
  featuredOnline: boolean;
  isBigDay: boolean;
  bigDaySpot: string | undefined;
}

export function LocationBar({ name, lat, lon, isFav, onToggleFav, hasForecast, featuredStation, featuredOnline, isBigDay, bigDaySpot }: Props) {
  const { t } = useTranslation();
  return (
    <div className="mb-4 flex flex-wrap items-baseline gap-2 sm:gap-3">
      <h1 className="font-display text-xl font-extrabold tracking-tight sm:text-2xl md:text-3xl">{name}</h1>
      {lat !== null && (
        <button
          onClick={onToggleFav}
          aria-label={isFav ? t('favorites.remove') : t('favorites.add')}
          aria-pressed={isFav}
          title={isFav ? t('favorites.remove') : t('favorites.add')}
          className={`self-center inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[0.7rem] font-medium transition-colors ${isFav ? 'border-accent/40 bg-accent/10 text-accent hover:bg-accent/20' : 'border-border bg-secondary text-muted-foreground hover:border-accent/40 hover:text-accent'}`}
        >
          <Star className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
          <span>{isFav ? t('index.favLabel') : t('index.favAdd')}</span>
        </button>
      )}
      {lat !== null && (
        <span className="text-[0.65rem] text-muted-foreground sm:text-[0.7rem]">
          {lat.toFixed(4)}°N {Math.abs(lon!).toFixed(4)}°{lon! < 0 ? 'W' : 'E'}
        </span>
      )}
      <div className="ml-auto flex items-center gap-2">
        {(() => {
          const pill = 'rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[0.6rem] uppercase tracking-widest text-primary sm:px-2.5 sm:text-[0.65rem]';
          const label = hasForecast ? t('index.live') : t('index.ready');
          // With a featured station the pill opens its full-screen live view
          return featuredStation ? (
            <Link
              to="/live"
              data-tour="live"
              title={t('station.liveButton', { name: featuredStation.name })}
              aria-label={t('station.liveButton', { name: featuredStation.name })}
              className="flex items-center gap-2 rounded-full border border-[#44cc88]/60 bg-[#44cc88]/10 px-3 py-1 text-[0.7rem] font-bold uppercase tracking-widest text-[#44cc88] shadow-[0_0_12px_rgba(68,204,136,0.25)] transition-all hover:border-[#44cc88] hover:bg-[#44cc88]/20 hover:shadow-[0_0_16px_rgba(68,204,136,0.45)] sm:px-3.5 sm:py-1.5 sm:text-xs"
            >
              <span className="relative flex h-4 w-4 items-center justify-center">
                <Radio className="h-4 w-4" />
                {featuredOnline && <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 animate-pulse rounded-full bg-[#44cc88]" aria-hidden />}
              </span>
              {label}
            </Link>
          ) : (
            <span className={pill}>{label}</span>
          );
        })()}
        {isBigDay && (
          <m.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-1.5 rounded-full border border-[#ffcc44]/60 bg-[#ffcc44]/10 px-3 py-1"
          >
            <img src={logoFlow} className="h-4 w-4 rounded-full" alt="" />
            <m.span
              animate={{ opacity: [1, 1, 0, 1] }}
              transition={{ duration: 1, repeat: Infinity, times: [0, 0.88, 0.9, 1], ease: 'linear' }}
              className="font-bold tracking-wide text-[#ffcc44]"
            >
              {bigDaySpot ? t('index.bigDayAt', { name: bigDaySpot }) : t('index.bigDay')}
            </m.span>
          </m.div>
        )}
      </div>
    </div>
  );
}
