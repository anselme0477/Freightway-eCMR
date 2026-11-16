import QRCode from 'qrcode';

const QR_PREFIX = 'elh-ecmr:';

export function ecmrQrPayload(referenceNumber: string): string {
  return `${QR_PREFIX}${referenceNumber}`;
}

export function referenceFromQrPayload(text: string): string | null {
  if (!text.startsWith(QR_PREFIX)) return null;
  const reference = text.slice(QR_PREFIX.length).trim();
  return reference.length > 0 ? reference : null;
}

export function renderEcmrQr(referenceNumber: string): Promise<string> {
  return QRCode.toDataURL(ecmrQrPayload(referenceNumber), { margin: 1, width: 240 });
}
