import QRCode from 'qrcode';
import { buildPublicTrackUrl } from '../public/publicRoutes';

const QR_PREFIX = 'elh-ecmr:';

export function ecmrQrPayload(referenceNumber: string): string {
  return `${QR_PREFIX}${referenceNumber}`;
}

export function referenceFromQrPayload(text: string): string | null {
  const trimmed = text.trim();
  const trackIdx = trimmed.indexOf('#track?');
  if (trackIdx >= 0) {
    const params = new URLSearchParams(trimmed.slice(trackIdx + '#track?'.length));
    const ref = (params.get('ref') ?? params.get('number') ?? '').trim();
    if (ref) return ref;
  }
  if (!trimmed.startsWith(QR_PREFIX)) return null;
  const reference = trimmed.slice(QR_PREFIX.length).trim();
  return reference.length > 0 ? reference : null;
}

/** QR encodes public #track URL (phone cameras) while scanner still accepts elh-ecmr: refs. */
export function renderEcmrQr(referenceNumber: string): Promise<string> {
  return QRCode.toDataURL(buildPublicTrackUrl(referenceNumber), { margin: 1, width: 240 });
}
