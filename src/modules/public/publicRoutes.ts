import type { LangCode } from '../../i18n/I18nProvider';
import { formatVerificationCodeDisplay, normalizeVerificationCode } from '../ecmr/verificationCode';

function publicBaseUrl(): string {
  return window.location.origin + window.location.pathname;
}

export function buildPublicTrackUrl(referenceOrOfficial: string, lang?: LangCode): string {
  const params = new URLSearchParams({ ref: referenceOrOfficial.trim() });
  if (lang) params.set('lang', lang);
  return `${publicBaseUrl()}#track?${params.toString()}`;
}

export function buildPublicVerifyUrl(referenceOrOfficial: string, exportHash: string, lang?: LangCode): string {
  const params = new URLSearchParams({ ref: referenceOrOfficial.trim(), hash: exportHash.trim() });
  if (lang) params.set('lang', lang);
  return `${publicBaseUrl()}#verify?${params.toString()}`;
}

/** Roadside / verify entry by 26-char code (Milestone I Phase 3). */
export function buildPublicCodeUrl(code: string, lang?: LangCode): string {
  const normalized = normalizeVerificationCode(code);
  const display = formatVerificationCodeDisplay(normalized);
  const params = new URLSearchParams({ c: display });
  if (lang) params.set('lang', lang);
  return `${publicBaseUrl()}#v?${params.toString()}`;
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

export function parsePublicCodeHash(): { code: string; lang: LangCode | null } | 'code-empty' | null {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'v') return 'code-empty';
  if (!hash.startsWith('v?')) return null;
  const params = new URLSearchParams(hash.split('?')[1] ?? '');
  const raw = (params.get('c') ?? params.get('code') ?? '').trim();
  const lang = params.get('lang') as LangCode | null;
  if (!raw) return 'code-empty';
  return { code: formatVerificationCodeDisplay(raw), lang };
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
  return (
    hash === 'track' ||
    hash.startsWith('track?') ||
    hash === 'verify' ||
    hash.startsWith('verify?') ||
    hash === 'v' ||
    hash.startsWith('v?')
  );
}

/** Bare #track / #verify / #v from marketing footer — skip public shell once user is signed in. */
export function shouldRenderPublicTrack(hasSession: boolean): boolean {
  const params = parsePublicTrackHash();
  if (!params) return false;
  if (params === 'track-empty' && hasSession) return false;
  return true;
}

export function shouldRenderPublicCode(hasSession: boolean): boolean {
  const params = parsePublicCodeHash();
  if (!params) return false;
  if (params === 'code-empty' && hasSession) return false;
  return true;
}

export function shouldRenderPublicVerify(hasSession: boolean): boolean {
  const params = parsePublicVerifyHash();
  if (!params) return false;
  if (params === 'verify-empty' && hasSession) return false;
  return true;
}