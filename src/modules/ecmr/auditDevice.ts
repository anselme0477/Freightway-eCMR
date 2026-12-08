const DEVICE_KEY = 'fw-ecmr-device-id';

export function getAuditDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    window.localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return 'unknown-device';
  }
}

export function getAuditUserAgent(): string {
  return typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 512) : '';
}