import { isEcmrOrder, normalizeOrder, type EcmrOrder } from './types';

const QUEUE_KEY = 'elh-ecmr-offline-queue';

export function readOfflineQueue(): EcmrOrder[] {
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isEcmrOrder).map(normalizeOrder) : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(orders: EcmrOrder[]): void {
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(orders));
}

export function clearOfflineQueue(): void {
  window.localStorage.removeItem(QUEUE_KEY);
}
