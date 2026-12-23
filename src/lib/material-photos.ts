import { supabase } from '@/integrations/supabase/client';

const BUCKET = 'material-photos';
const MARKER = `/${BUCKET}/`;
const EXPIRES_S = 24 * 60 * 60;

/** Object path inside the bucket, from a stored or a signed photo URL */
export function photoPath(url: string): string | null {
  const idx = url.indexOf(MARKER);
  return idx === -1 ? null : url.slice(idx + MARKER.length).split('?')[0];
}

// The bucket is private: photo_url only identifies the object, and each load
// swaps it for a temporary URL
export async function withSignedPhotos<T extends { photo_url?: string | null }>(rows: T[]): Promise<T[]> {
  const paths = rows.flatMap(r => (r.photo_url ? photoPath(r.photo_url) ?? [] : []));
  if (!paths.length) return rows;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, EXPIRES_S);
  if (error) console.error('Photo URLs:', error.message);
  const signed = new Map((data ?? []).map(d => [d.path, d.signedUrl]));
  return rows.map(r => {
    const url = r.photo_url ? signed.get(photoPath(r.photo_url) ?? '') : undefined;
    return url ? { ...r, photo_url: url } : r;
  });
}
