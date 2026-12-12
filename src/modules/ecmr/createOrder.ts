import { emptyLegalData, syncLegalFromLegacyOrder } from './cmrLegal';
import type { EcmrOrder, FieldNote, LocationStamp, NewEcmrInput } from './types';

export function createEcmrOrder(input: NewEcmrInput, location: LocationStamp | null, note: FieldNote | null): EcmrOrder {
  const now = new Date().toISOString();
  return {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    officialCmrNumber: null,
    activatedAt: null,
    immutableAt: null,
    legalData: syncLegalFromLegacyOrder(
      input.legalData ?? emptyLegalData(),
      input.cargoDetails,
      input.driverName,
    ),
    timestamp: now,
    history: [{ status: input.status, at: now, source: 'driver' }],
    approvedAt: null,
    signatures: [],
    locationStamp: location,
    fieldNotes: note ? [note] : [],
    sealedAt: null,
    roadsideVisibleUntil: null,
    sealExportHash: null,
    verificationCode: null,
    exportHashAt: null,
    createdByUserId: null,
  };
}
