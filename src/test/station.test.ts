import { describe, expect, it } from 'vitest';
import { nearestStation, isFresh, type Station, type StationReading } from '@/lib/stations';
import { dayMax, directionStability, forecastAt, windTrend } from '@/lib/station-stats';

const NOW = Date.parse('2026-06-15T12:00:00Z');

function reading(minutesAgo: number, values: Partial<StationReading> = {}): StationReading {
  return {
    id: minutesAgo, station_id: 's', recorded_at: new Date(NOW - minutesAgo * 60000).toISOString(),
    wind_speed_kn: 10, wind_gust_kn: 12, wind_dir_deg: 180, temp_c: 20, humidity: 50,
    rain_rate_mm: 0, uv_index: 3, pressure_hpa: 1015, ...values,
  };
}

const station: Station = {
  id: 's', name: 'Spot', lat: 41.27, lon: 2.04, radius_km: 5, is_featured: true, sea_bearing: 160,
};

describe('stations', () => {
  it('matches a spot only inside the station radius', () => {
    expect(nearestStation([station], 41.29, 2.04)).toBe(station);
    expect(nearestStation([station], 41.4, 2.04)).toBeNull();
  });

  it('treats an old reading as offline', () => {
    expect(isFresh(reading(5), NOW)).toBe(true);
    expect(isFresh(reading(11), NOW)).toBe(false);
  });
});

describe('station stats', () => {
  it('detects rising wind', () => {
    const rows = [1, 3, 5].map(m => reading(m, { wind_speed_kn: 15 }))
      .concat([21, 23, 25].map(m => reading(m, { wind_speed_kn: 8 })));
    expect(windTrend(rows, NOW)).toBe('up');
    expect(windTrend(rows.slice(0, 3), NOW)).toBeNull();
  });

  it('keeps the higher maximum between the database and memory', () => {
    const max = dayMax([reading(1, { wind_speed_kn: 20 })], { windKn: 15, windAt: null, gustKn: 30, gustAt: null }, 0);
    expect(max).toMatchObject({ windKn: 20, gustKn: 30 });
  });

  it('measures direction across north as stable', () => {
    const rows = [358, 2, 0, 359, 1].map((d, i) => reading(i + 1, { wind_dir_deg: d }));
    expect(directionStability(rows, NOW)?.level).toBe('stable');
  });

  it('interpolates the forecast and does not bridge gaps', () => {
    const points = [{ t: 0, kmh: 10 }, { t: 3600_000, kmh: 20 }, { t: 24 * 3600_000, kmh: 30 }];
    expect(forecastAt(points, 1800_000)).toBe(15);
    expect(forecastAt(points, 7200_000)).toBeNull();
  });
});
