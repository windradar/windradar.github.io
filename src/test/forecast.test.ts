import { describe, expect, it } from 'vitest';
import { findBestWindow } from '@/lib/best-window';
import { preferWind100, windInfo } from '@/lib/weather-helpers';
import { photoPath } from '@/lib/material-photos';

describe('windInfo', () => {
  it('uses English abbreviations', () => {
    expect(windInfo(225).short).toBe('SW');
    expect(windInfo(270).short).toBe('W');
    expect(windInfo(359).short).toBe('N');
  });
});

describe('findBestWindow', () => {
  const hours = ['10', '11', '12', '13'];
  const h = {
    time: hours.map(x => `2026-06-15T${x}:00`),
    wind_speed_10m: [5, 30, 35, 5],
    wind_gusts_10m: [8, 40, 45, 8],
    wind_direction_10m: [180, 180, 180, 180],
  };

  it('returns the run above the threshold', () => {
    expect(findBestWindow(h, [0, 1, 2, 3], 10)).toMatchObject({ kind: 'window', start: '11:00', end: '13:00', gustKmh: 45 });
  });

  it('reports the maximum when nothing reaches it', () => {
    expect(findBestWindow(h, [0, 1, 2, 3], 40)).toMatchObject({ kind: 'none', maxAt: '12:00' });
  });
});

describe('preferWind100', () => {
  it('falls back to 10 m where there is no 100 m value', () => {
    const out = preferWind100({ hourly: { wind_speed_10m: [1, 2], wind_speed_100m: [10, null] } });
    expect(out.hourly.wind_speed_10m).toEqual([10, 2]);
  });
});

describe('photoPath', () => {
  it('reads the object path from stored and signed URLs', () => {
    const base = 'https://x.supabase.co/storage/v1/object';
    expect(photoPath(`${base}/public/material-photos/u/a.jpg`)).toBe('u/a.jpg');
    expect(photoPath(`${base}/sign/material-photos/u/a.jpg?token=t`)).toBe('u/a.jpg');
    expect(photoPath(`${base}/public/other/a.jpg`)).toBeNull();
  });
});
