import type { EcmrOrder } from './types';

export function normalizeExportHashHex(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, '');
}

/** SHA-256 of raw bytes (Milestone I — PDF file fingerprint). */
export async function sha256HexFromBytes(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256HexFromPdfFile(file: File): Promise<string> {
  if (file.type && file.type !== 'application/pdf') {
    throw new Error('not_pdf');
  }
  return sha256HexFromBytes(await file.arrayBuffer());
}

/** Legacy JSON payload hash (pre Milestone I Phase 1). Re-export PDF to refresh fingerprint. */
export async function computeEcmrExportHash(order: EcmrOrder): Promise<string> {
  const payload = JSON.stringify({
    id: order.id,
    referenceNumber: order.referenceNumber,
    officialCmrNumber: order.officialCmrNumber,
    status: order.status,
    truckLicensePlate: order.truckLicensePlate,
    trailerLicensePlate: order.trailerLicensePlate,
    driverName: order.driverName,
    cargoDetails: order.cargoDetails,
    legalData: order.legalData,
    signatures: order.signatures,
    immutableAt: order.immutableAt,
    approvedAt: order.approvedAt,
  });
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}