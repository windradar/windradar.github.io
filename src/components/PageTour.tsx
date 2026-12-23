import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { useConsent } from '@/hooks/useConsent';
import { TOURS, TOUR_REPLAY_EVENT, hiddenTours, hideTour, type PageTourDef, type TourStep } from '@/lib/tour';

const GAP = 12;
const PAD = 6;

/** First element matching the selector that is actually rendered (some exist twice, mobile and desktop) */
function visible(selector: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

interface Active {
  def: PageTourDef;
  steps: TourStep[];
}

export function PageTour() {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const { needsBanner } = useConsent();
  const [active, setActive] = useState<Active | null>(null);
  const [index, setIndex] = useState(0);
  const [never, setNever] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  // Closed tours do not come back until the app is opened again
  const seen = useRef(new Set<string>());

  const start = useCallback((def: PageTourDef) => {
    const steps = def.steps.filter(s => !s.target || visible(s.target));
    if (!steps.length) return;
    setIndex(0);
    setNever(false);
    setActive({ def, steps });
  }, []);

  // Automatic start, once the page has its content
  useEffect(() => {
    setActive(null);
    const def = TOURS[pathname];
    if (!def || needsBanner || seen.current.has(def.id) || hiddenTours().includes(def.id)) return;
    let settle: number | undefined;
    const poll = window.setInterval(() => {
      if (!visible(def.ready)) return;
      window.clearInterval(poll);
      // Let the rest of the cards and charts appear before picking the steps
      settle = window.setTimeout(() => start(def), 900);
    }, 300);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(settle);
    };
  }, [pathname, needsBanner, start]);

  useEffect(() => {
    const onReplay = () => {
      const def = TOURS[pathname];
      // The menu that asked for it has to close first
      if (def) window.setTimeout(() => start(def), 250);
    };
    window.addEventListener(TOUR_REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(TOUR_REPLAY_EVENT, onReplay);
  }, [pathname, start]);

  const close = useCallback(() => {
    if (!active) return;
    seen.current.add(active.def.id);
    if (never) hideTour(active.def.id);
    setActive(null);
  }, [active, never]);

  const current = active?.steps[index];

  // Bring the element into view and follow it while the layout moves
  useEffect(() => {
    setRect(null);
    if (!current?.target) return;
    const el = visible(current.target);
    if (!el) return;
    const tall = el.getBoundingClientRect().height > window.innerHeight * 0.5;
    el.scrollIntoView({ block: tall ? 'start' : 'center', behavior: 'auto' });
    const measure = () => {
      const r = el.getBoundingClientRect();
      setRect(prev => (prev && prev.top === r.top && prev.left === r.left && prev.width === r.width && prev.height === r.height ? prev : r));
    };
    measure();
    const id = window.setInterval(measure, 200);
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [current]);

  // Below the element if it fits, else above, else pinned to the bottom
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const { offsetWidth: w, offsetHeight: h } = card;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!rect) {
      setPos({ top: (vh - h) / 2, left: (vw - w) / 2 });
      return;
    }
    const left = Math.min(Math.max(GAP, rect.left + rect.width / 2 - w / 2), vw - w - GAP);
    let top = vh - h - GAP;
    if (rect.bottom + GAP + h <= vh) top = rect.bottom + GAP;
    else if (rect.top - GAP - h >= 0) top = rect.top - GAP - h;
    else if (rect.top > vh - rect.bottom) top = GAP;
    setPos({ top, left });
  }, [rect, index, active]);

  useEffect(() => {
    if (active) nextRef.current?.focus({ preventScroll: true });
  }, [active, index]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') setIndex(i => Math.min(active.steps.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex(i => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, close]);

  if (!active || !current) return null;

  const text = `tour.${active.def.id}.${current.key}`;
  const last = index === active.steps.length - 1;
  const button = 'rounded-md px-3 py-1.5 text-xs font-bold transition';

  return (
    <div className="fixed inset-0 z-[2000]">
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none fixed rounded-lg border-2 border-primary shadow-[0_0_0_9999px_rgba(0,0,0,0.6)] transition-all duration-200"
          style={{ top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-black/60" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="fixed w-[min(340px,calc(100vw-24px))] rounded-xl border border-primary/40 bg-card p-4 text-foreground shadow-2xl"
        style={pos ?? { visibility: 'hidden' }}
      >
        <div className="flex items-start gap-2">
          <h2 id="tour-title" className="min-w-0 flex-1 font-display text-sm font-extrabold">{t(`${text}.title`)}</h2>
          <button type="button" onClick={close} aria-label={t('common.close')} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>
        <p id="tour-body" className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{t(`${text}.body`)}</p>

        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={never} onChange={e => setNever(e.target.checked)} />
          {t('tour.never')}
        </label>

        <div className="mt-3 flex items-center gap-2">
          <span className="mr-auto font-mono text-[0.7rem] text-muted-foreground">{index + 1} / {active.steps.length}</span>
          {index > 0 && (
            <button type="button" onClick={() => setIndex(index - 1)} className={`${button} border border-border hover:border-primary`}>
              {t('tour.prev')}
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            onClick={() => (last ? close() : setIndex(index + 1))}
            className={`${button} bg-primary text-primary-foreground hover:brightness-110`}
          >
            {last ? t('tour.done') : t('tour.next')}
          </button>
        </div>
      </div>
    </div>
  );
}
