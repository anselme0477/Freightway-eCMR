import type { EcmrOrder, FieldNote, LocationStamp, NewEcmrInput } from './types';

export function createEcmrOrder(input: NewEcmrInput, location: LocationStamp | null, note: FieldNote | null): EcmrOrder {
  const now = new Date().toISOString();
  return {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    timestamp: now,
    history: [{ status: input.status, at: now, source: 'driver' }],
    approvedAt: null,
    signatures: [],
    locationStamp: location,
    fieldNotes: note ? [note] : [],
  };
}
