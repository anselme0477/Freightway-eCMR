import type { LocationStamp } from './types';

export type GeoCaptureError = 'unavailable' | 'permission' | 'timeout' | 'failed';

export type GeoCaptureResult =
  | { ok: true; stamp: LocationStamp; accuracyM: number | null }
  | { ok: false; reason: GeoCaptureError };

const GEO_TIMEOUT_MS = 12_000;
const GEO_CACHE_MS = 30_000;

function roundCoordinate(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

export function captureLocation(): Promise<GeoCaptureResult> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({ ok: false, reason: 'unavailable' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          ok: true,
          stamp: {
            lat: roundCoordinate(position.coords.latitude),
            lng: roundCoordinate(position.coords.longitude),
            city: '',
            capturedAt: new Date(position.timestamp).toISOString(),
          },
          accuracyM: typeof position.coords.accuracy === 'number' ? Math.round(position.coords.accuracy) : null,
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) resolve({ ok: false, reason: 'permission' });
        else if (error.code === error.POSITION_UNAVAILABLE) resolve({ ok: false, reason: 'unavailable' });
        else if (error.code === error.TIMEOUT) resolve({ ok: false, reason: 'timeout' });
        else resolve({ ok: false, reason: 'failed' });
      },
      { enableHighAccuracy: true, timeout: GEO_TIMEOUT_MS, maximumAge: GEO_CACHE_MS },
    );
  });
}

export function formatLocation(location: LocationStamp): string {
  const place = location.city ? `${location.city} ` : '';
  return `${place}(${location.lat.toFixed(4)}, ${location.lng.toFixed(4)})`;
}
