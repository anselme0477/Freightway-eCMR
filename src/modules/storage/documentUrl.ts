import { supabase } from '../../lib/supabase';

export const STAGING_REF_PREFIX = 'freightway-staging:';

export function isStagingDocumentRef(url: string): boolean {
  return url.startsWith(STAGING_REF_PREFIX);
}

export function parseStagingRef(ref: string): { bucket: string; path: string } {
  const rest = ref.slice(STAGING_REF_PREFIX.length);
  const slash = rest.indexOf('/');
  if (slash <= 0) throw new Error('Invalid staging reference');
  return { bucket: rest.slice(0, slash), path: rest.slice(slash + 1) };
}

export async function resolveDocumentUrl(url: string): Promise<string> {
  if (!isStagingDocumentRef(url)) return url;
  const { bucket, path } = parseStagingRef(url);
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) throw error ?? new Error('Could not sign staging URL');
  return data.signedUrl;
}