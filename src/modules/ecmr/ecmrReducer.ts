import {
  SIGNATURE_ROLES,
  type EcmrHistorySource,
  type EcmrOrder,
  type EcmrSignature,
  type EcmrStatus,
  type FieldNote,
  type LocationStamp,
} from './types';

export type EcmrAction =
  | { type: 'add'; order: EcmrOrder }
  | { type: 'ingest'; orders: EcmrOrder[] }
  | { type: 'replace'; orders: EcmrOrder[] }
  | { type: 'changeStatus'; id: string; status: EcmrStatus; source: EcmrHistorySource; at: string }
  | { type: 'approve'; id: string; at: string }
  | { type: 'addSignature'; id: string; signature: EcmrSignature; location: LocationStamp | null; note: FieldNote | null };

export function ecmrReducer(orders: EcmrOrder[], action: EcmrAction): EcmrOrder[] {
  switch (action.type) {
    case 'add':
      return [action.order, ...orders.filter((order) => order.id !== action.order.id)];
    case 'ingest': {
      const incomingIds = new Set(action.orders.map((order) => order.id));
      const existing = orders.filter((order) => !incomingIds.has(order.id));
      return [...action.orders, ...existing];
    }
    case 'replace':
      return action.orders;
    case 'changeStatus':
      return orders.map((order) =>
        order.id === action.id
          ? {
              ...order,
              status: action.status,
              history: [...order.history, { status: action.status, at: action.at, source: action.source }],
            }
          : order,
      );
    case 'approve':
      return orders.map((order) =>
        order.id === action.id && order.approvedAt === null ? { ...order, approvedAt: action.at } : order,
      );
    case 'addSignature':
      return orders.map((order) => applySignature(order, action.signature, action.location, action.note, action.id));
  }
}

function applySignature(
  order: EcmrOrder,
  signature: EcmrSignature,
  location: LocationStamp | null,
  note: FieldNote | null,
  id: string,
): EcmrOrder {
  if (order.id !== id || order.signatures.some((existing) => existing.role === signature.role)) return order;

  const signatures = [...order.signatures, signature];
  const fieldNotes = note ? [...order.fieldNotes, note] : order.fieldNotes;
  const signed = { ...order, signatures, locationStamp: location ?? order.locationStamp, fieldNotes };
  const fullySigned = SIGNATURE_ROLES.every((role) => signatures.some((existing) => existing.role === role));
  if (!fullySigned || order.status === 'Completed') return signed;

  return {
    ...signed,
    status: 'Completed',
    history: [...order.history, { status: 'Completed', at: signature.signedAt, source: 'driver' }],
  };
}
