// Page tour: which pages have one, their steps and what the user chose to hide.

export interface TourStep {
  /** Text key: tour.<page>.<key>.title / body */
  key: string;
  /** CSS selector of the element to highlight; without it the step is centred */
  target?: string;
}

export interface PageTourDef {
  id: string;
  /** The tour starts by itself once this element is on screen */
  ready: string;
  steps: TourStep[];
}

const at = (name: string) => `[data-tour="${name}"]`;
const step = (key: string, name: string = key): TourStep => ({ key, target: at(name) });

export const TOURS: Record<string, PageTourDef> = {
  '/': {
    id: 'home',
    ready: at('wind'),
    steps: [
      { key: 'welcome' },
      step('search'), step('map'), step('favorites'), step('date'), step('menu'), step('live'),
      step('spots'), step('vane'), step('wind'), step('gear'), step('sea'), step('temp'), step('chart'),
      step('week'), step('table'), step('station'), step('charts'),
    ],
  },
  '/map': {
    id: 'map',
    ready: at('mapview'),
    steps: [step('view', 'mapview'), step('locate'), step('time')],
  },
  '/live': {
    id: 'live',
    ready: at('live-wind'),
    steps: [step('wind', 'live-wind'), step('vane', 'live-vane'), step('actions', 'live-actions'), step('chart', 'live-chart')],
  },
  '/sessions': {
    id: 'sessions',
    ready: at('new-session'),
    steps: [step('new', 'new-session'), step('card'), step('summary'), step('history')],
  },
  '/sessions/card': {
    id: 'card',
    ready: at('templates'),
    steps: [step('templates'), step('options'), step('reset')],
  },
  '/materials': {
    id: 'materials',
    ready: at('sports'),
    steps: [step('sports'), step('slots')],
  },
  '/profile': {
    id: 'profile',
    ready: at('preferences'),
    steps: [step('account'), step('preferences'), step('whatsapp'), step('password'), step('delete')],
  },
  '/help': {
    id: 'help',
    ready: at('help-search'),
    steps: [step('search', 'help-search'), step('contents', 'help-contents')],
  },
};

const HIDDEN_KEY = 'windradar_tour_hidden';
export const TOUR_REPLAY_EVENT = 'windradar-tour-replay';

export function hiddenTours(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function hideTour(id: string) {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify([...new Set([...hiddenTours(), id])]));
  } catch { /* private mode: the tour just shows again */ }
}

/** Shows the current page's tour now and brings back the hidden ones */
export function replayTour() {
  try { localStorage.removeItem(HIDDEN_KEY); } catch { /* ignore */ }
  window.dispatchEvent(new Event(TOUR_REPLAY_EVENT));
}
