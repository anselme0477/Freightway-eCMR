import type { EcmrOrder } from '../../ecmr/types';
import { isLegallySigned } from '../../ecmr/signatures';

export type OrderEventKind = 'uploaded' | 'completed' | 'discrepancy';

export type OrderEvent = {
  id: string;
  kind: OrderEventKind;
  orderId: string;
  referenceNumber: string;
  createdAt: string;
};

export type NotificationItem = OrderEvent & { read: boolean };

function toEvent(order: EcmrOrder, kind: OrderEventKind, createdAt: string): OrderEvent {
  return {
    id: `${order.id}:${kind}:${createdAt}`,
    kind,
    orderId: order.id,
    referenceNumber: order.referenceNumber,
    createdAt,
  };
}

export function diffOrderEvents(previous: EcmrOrder[], next: EcmrOrder[], createdAt: string): OrderEvent[] {
  const previousById = new Map(previous.map((order) => [order.id, order]));
  const events: OrderEvent[] = [];

  for (const order of next) {
    const before = previousById.get(order.id);
    if (!before) {
      events.push(toEvent(order, order.status === 'Discrepancy' ? 'discrepancy' : 'uploaded', createdAt));
    } else if (order.status === 'Completed' && isLegallySigned(order) && !isLegallySigned(before)) {
      events.push(toEvent(order, 'completed', createdAt));
    }
  }

  return events;
}
