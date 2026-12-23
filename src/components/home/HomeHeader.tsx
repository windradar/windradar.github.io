import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Map as MapIcon } from 'lucide-react';
import { SearchWithSuggestions } from '@/components/SearchSuggestions';
import { FavoritesButton } from '@/components/FavoritesButton';
import { ThemeSelector } from '@/components/ThemeSelector';
import { LanguageSelector } from '@/components/LanguageSelector';
import { UserMenu } from '@/components/UserMenu';
import type { AppSettings } from '@/components/SettingsPanel';
import logoFlow from '@/assets/logo-flow.png';

interface Props {
  name: string;
  lat: number | null;
  lon: number | null;
  favKey: number;
  onFavChanged: () => void;
  onSelect: (name: string, lat: number, lon: number) => void;
  dateInput: React.ReactNode;
  settings: AppSettings;
  onSettingsChange: (settings: AppSettings) => void;
  onShareWhatsapp?: () => void;
}

export function HomeHeader({ name, lat, lon, favKey, onFavChanged, onSelect, dateInput, settings, onSettingsChange, onShareWhatsapp }: Props) {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-2xl">
      <div className="mx-auto max-w-[1300px] px-3 py-2.5 sm:px-5">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex-shrink-0 flex items-center gap-1.5">
            <img src={logoFlow} alt="WindFlowRadar" className="h-8 w-8 rounded-full sm:h-9 sm:w-9" />
            <span className="hidden md:inline font-display text-base font-extrabold tracking-tight sm:text-lg bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">WindFlowRadar</span>
          </div>
          <div data-tour="search" className="hidden min-w-0 flex-1 sm:block">
            <SearchWithSuggestions onSelect={onSelect} showLocate />
          </div>
          <Link data-tour="map"
            to={lat !== null && lon !== null ? `/map?lat=${lat}&lon=${lon}` : '/map'}
            aria-label={t('map.title')}
            title={t('map.title')}
            className="flex h-[42px] w-[42px] flex-shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <MapIcon className="h-4 w-4" />
          </Link>
          <div data-tour="favorites"><FavoritesButton
            onSelect={onSelect}
            refreshKey={favKey}
            currentSpot={lat !== null && lon !== null ? { name, lat, lon } : null}
            onFavChanged={onFavChanged}
          /></div>
          <div data-tour="date" className="hidden sm:block">{dateInput}</div>
          <div className="flex-1 sm:hidden" />
          <ThemeSelector />
          <LanguageSelector />
          <div data-tour="menu"><UserMenu
            settings={settings}
            onSettingsChange={onSettingsChange}
            onShareWhatsapp={onShareWhatsapp}
          /></div>
        </div>
        {/* Mobile: search and date get their own row instead of squeezing into the first one */}
        <div className="mt-2 flex items-center gap-2 sm:hidden">
          <div data-tour="search" className="min-w-0 flex-1">
            <SearchWithSuggestions onSelect={onSelect} showLocate />
          </div>
          <div data-tour="date">{dateInput}</div>
        </div>
      </div>
    </header>
  );
}
