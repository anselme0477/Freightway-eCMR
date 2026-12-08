import type { EcmrSignature, LocationStamp } from './types';

const QUEUE_KEY = 'fw-ecmr-pending-signatures';

export type PendingSignature = {
  localId: string;
  ecmrId: string;
  tenantId: string;
  referenceNumber: string;
  signature: EcmrSignature;
  location: LocationStamp | null;
  queuedAt: string;
};

export function readPendingSignatures(): PendingSignature[] {
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isPendingSignature) : [];
  } catch {
    return [];
  }
}

function writePendingSignatures(entries: PendingSignature[]): void {
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(entries));
}

export function enqueueSignature(
  tenantId: string,
  order: { id: string; referenceNumber: string },
  signature: EcmrSignature,
  location: LocationStamp | null,
): void {
  const entry: PendingSignature = {
    localId: crypto.randomUUID(),
    ecmrId: order.id,
    tenantId,
    referenceNumber: order.referenceNumber,
    signature,
    location,
    queuedAt: new Date().toISOString(),
  };
  writePendingSignatures([...readPendingSignatures(), entry]);
}

export function removePendingSignature(localId: string): void {
  writePendingSignatures(readPendingSignatures().filter((e) => e.localId !== localId));
}

function isPendingSignature(value: unknown): value is PendingSignature {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Partial<PendingSignature>;
  return (
    typeof row.localId === 'string' &&
    typeof row.ecmrId === 'string' &&
    typeof row.tenantId === 'string' &&
    typeof row.referenceNumber === 'string' &&
    typeof row.queuedAt === 'string' &&
    typeof row.signature === 'object' &&
    row.signature !== null
  );
}