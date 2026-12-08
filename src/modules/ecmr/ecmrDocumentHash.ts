import type { EcmrOrder } from './types';

/** Stable fingerprint for PDF footer / verify (Milestone C). */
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