import QRCode from 'qrcode';
import { buildPublicCodeUrl, buildPublicTrackUrl } from '../public/publicRoutes';
import { isVerificationCode26, normalizeVerificationCode } from './verificationCode';

const QR_PREFIX = 'elh-ecmr:';

export function ecmrQrPayload(referenceNumber: string): string {
  return `${QR_PREFIX}${referenceNumber}`;
}

export type EcmrQrScan =
  | { kind: 'reference'; value: string }
  | { kind: 'verificationCode'; value: string };

export function parseEcmrQrScan(text: string): EcmrQrScan | null {
  const trimmed = text.trim();
  const codeIdx = trimmed.indexOf('#v?');
  if (codeIdx >= 0) {
    const params = new URLSearchParams(trimmed.slice(codeIdx + '#v?'.length));
    const raw = (params.get('c') ?? params.get('code') ?? '').trim();
    if (isVerificationCode26(raw)) {
      return { kind: 'verificationCode', value: normalizeVerificationCode(raw) };
    }
  }
  if (isVerificationCode26(trimmed)) {
    return { kind: 'verificationCode', value: normalizeVerificationCode(trimmed) };
  }
  const trackIdx = trimmed.indexOf('#track?');
  if (trackIdx >= 0) {
    const params = new URLSearchParams(trimmed.slice(trackIdx + '#track?'.length));
    const ref = (params.get('ref') ?? params.get('number') ?? '').trim();
    if (ref) return { kind: 'reference', value: ref };
  }
  if (trimmed.startsWith(QR_PREFIX)) {
    const reference = trimmed.slice(QR_PREFIX.length).trim();
    if (reference.length > 0) return { kind: 'reference', value: reference };
  }
  return null;
}

/** @deprecated Use parseEcmrQrScan */
export function referenceFromQrPayload(text: string): string | null {
  const parsed = parseEcmrQrScan(text);
  return parsed?.kind === 'reference' ? parsed.value : null;
}

/** Driver-facing QR still opens public track by reference. */
export function renderEcmrQr(referenceNumber: string): Promise<string> {
  return QRCode.toDataURL(buildPublicTrackUrl(referenceNumber), { margin: 1, width: 240 });
}

export function renderVerificationCodeQr(code: string): Promise<string> {
  return QRCode.toDataURL(buildPublicCodeUrl(code), { margin: 1, width: 200 });
}