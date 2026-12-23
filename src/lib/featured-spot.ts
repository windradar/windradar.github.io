export interface FeaturedSpot {
  name: string;
  lat: number;
  lon: number;
}

const KEY = 'windradar_featured_spot';

export function loadFeaturedSpot(): FeaturedSpot | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return typeof s?.name === 'string' && Number.isFinite(s.lat) && Number.isFinite(s.lon) ? s : null;
  } catch {
    return null;
  }
}

export function saveFeaturedSpot({ name, lat, lon }: FeaturedSpot): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ name, lat, lon }));
  } catch { /* storage unavailable */ }
}
