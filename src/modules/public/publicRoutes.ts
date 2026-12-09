import type { LangCode } from '../../i18n/I18nProvider';

export function buildPublicTrackUrl(referenceOrOfficial: string, lang?: LangCode): string {
  const base = window.location.origin + window.location.pathname;
  const params = new URLSearchParams({ ref: referenceOrOfficial.trim() });
  if (lang) params.set('lang', lang);
  return `${base}#track?${params.toString()}`;
}

export function buildPublicVerifyUrl(referenceOrOfficial: string, exportHash: string, lang?: LangCode): string {
  const base = window.location.origin + window.location.pathname;
  const params = new URLSearchParams({ ref: referenceOrOfficial.trim(), hash: exportHash.trim() });
  if (lang) params.set('lang', lang);
  return `${base}#verify?${params.toString()}`;
}

export function parsePublicTrackHash(): { ref: string; lang: LangCode | null } | 'track-empty' | null {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'track') return 'track-empty';
  if (!hash.startsWith('track?')) return null;
  const params = new URLSearchParams(hash.split('?')[1] ?? '');
  const ref = (params.get('ref') ?? params.get('number') ?? '').trim();
  const lang = params.get('lang') as LangCode | null;
  if (!ref) return 'track-empty';
  return { ref, lang };
}

export function parsePublicVerifyHash(): { ref: string; hash: string; lang: LangCode | null } | 'verify-empty' | null {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'verify') return 'verify-empty';
  if (!hash.startsWith('verify?')) return null;
  const params = new URLSearchParams(hash.split('?')[1] ?? '');
  const ref = (params.get('ref') ?? '').trim();
  const exportHash = (params.get('hash') ?? '').trim();
  const lang = params.get('lang') as LangCode | null;
  if (!ref && !exportHash) return 'verify-empty';
  return { ref, hash: exportHash, lang };
}

export function isPublicEcmrHash(): boolean {
  const hash = window.location.hash.replace(/^#/, '');
  return hash === 'track' || hash.startsWith('track?') || hash === 'verify' || hash.startsWith('verify?');
}

/** Bare #track / #verify from marketing footer — skip public shell once user is signed in. */
export function shouldRenderPublicTrack(hasSession: boolean): boolean {
  const params = parsePublicTrackHash();
  if (!params) return false;
  if (params === 'track-empty' && hasSession) return false;
  return true;
}

export function shouldRenderPublicVerify(hasSession: boolean): boolean {
  const params = parsePublicVerifyHash();
  if (!params) return false;
  if (params === 'verify-empty' && hasSession) return false;
  return true;
}