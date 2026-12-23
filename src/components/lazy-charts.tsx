import { lazy, Suspense, type ComponentProps, type ComponentType } from 'react';

// Chart.js is the heaviest part of the first screen and none of it is needed to
// read the current conditions: each chart loads after the page is shown

function deferred<P extends object>(load: () => Promise<ComponentType<P>>, placeholder: string) {
  const Chart = lazy(async () => ({ default: await load() })) as unknown as ComponentType<P>;
  return function DeferredChart(props: P) {
    return (
      <Suspense fallback={<div className={placeholder} aria-hidden="true" />}>
        <Chart {...props} />
      </Suspense>
    );
  };
}

export const StationWindChart = deferred<ComponentProps<typeof import('./StationWindChart').StationWindChart>>(
  () => import('./StationWindChart').then(m => m.StationWindChart), 'min-h-[120px]');
export const WindCharts = deferred<ComponentProps<typeof import('./WindCharts').WindCharts>>(
  () => import('./WindCharts').then(m => m.WindCharts), 'min-h-[260px]');
export const WindCompareChart = deferred<ComponentProps<typeof import('./WindCompareChart').WindCompareChart>>(
  () => import('./WindCompareChart').then(m => m.WindCompareChart), 'min-h-[260px]');
export const StationHistoryCard = deferred<ComponentProps<typeof import('./StationHistoryCard').StationHistoryCard>>(
  () => import('./StationHistoryCard').then(m => m.StationHistoryCard), 'min-h-[260px]');
