import { SEED_ORDERS } from './seed';
import { isEcmrOrder, normalizeOrder, type EcmrOrder } from './types';

const ORDERS_KEY = 'elh-ecmr-orders';

export function loadInitialOrders(): EcmrOrder[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_KEY);
    if (raw === null) return SEED_ORDERS;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isEcmrOrder).map(normalizeOrder) : SEED_ORDERS;
  } catch {
    return SEED_ORDERS;
  }
}

export function saveOrders(orders: EcmrOrder[]): void {
  window.localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
}
