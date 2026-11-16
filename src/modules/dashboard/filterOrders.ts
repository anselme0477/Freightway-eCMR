import type { EcmrOrder, EcmrStatus } from '../ecmr/types';

export type EcmrFilters = {
  status: EcmrStatus | 'all';
  query: string;
};

export const EMPTY_FILTERS: EcmrFilters = { status: 'all', query: '' };

function compact(value: string): string {
  return value.toUpperCase().replace(/[\s-]/g, '');
}

function latestActivityTime(order: EcmrOrder): number {
  const times = [
    order.timestamp,
    order.approvedAt ?? '',
    ...order.history.map((entry) => entry.at),
    ...order.signatures.map((signature) => signature.signedAt),
  ];
  return times.reduce((latest, at) => {
    const time = Date.parse(at);
    return Number.isFinite(time) && time > latest ? time : latest;
  }, 0);
}

export function filterOrders(orders: EcmrOrder[], filters: EcmrFilters): EcmrOrder[] {
  const needle = compact(filters.query.trim());

  return orders
    .filter((order) => filters.status === 'all' || order.status === filters.status)
    .filter(
      (order) =>
        needle === '' ||
        [order.referenceNumber, order.truckLicensePlate, order.trailerLicensePlate, order.driverName].some((field) =>
          compact(field).includes(needle),
        ),
    )
    .sort((a, b) => latestActivityTime(b) - latestActivityTime(a));
}
