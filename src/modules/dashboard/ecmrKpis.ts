import type { EcmrOrder } from '../ecmr/types';
import { isLegallySigned } from '../ecmr/signatures';

export type EcmrKpis = {
  totalToday: number;
  inTransit: number;
  completedSigned: number;
  issues: number;
};

function isSameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function computeEcmrKpis(orders: EcmrOrder[], now: Date): EcmrKpis {
  const kpis: EcmrKpis = { totalToday: 0, inTransit: 0, completedSigned: 0, issues: 0 };

  for (const order of orders) {
    if (isSameLocalDay(new Date(order.timestamp), now)) kpis.totalToday += 1;
    if (order.status === 'In Transit') kpis.inTransit += 1;
    if (order.status === 'Completed' && isLegallySigned(order)) kpis.completedSigned += 1;
    if (order.status === 'Discrepancy') kpis.issues += 1;
  }

  return kpis;
}
