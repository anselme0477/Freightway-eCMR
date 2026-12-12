import { emptyLegalData, parseLegalData, type CmrLegalData } from './cmrLegal';

export const ECMR_STATUSES = [
  'Draft',
  'Planned',
  'Loading',
  'In Transit',
  'Loaded',
  'Unloading',
  'Unloaded',
  'Completed',
  'Signed',
  'Discrepancy',
] as const;

export type EcmrStatus = (typeof ECMR_STATUSES)[number];

export type EcmrHistorySource = 'driver' | 'dispatcher';

export type EcmrHistoryEntry = {
  status: EcmrStatus;
  at: string;
  source: EcmrHistorySource;
};

export const SIGNATURE_ROLES = ['shipper', 'carrier', 'consignee'] as const;

export type SignatureRole = (typeof SIGNATURE_ROLES)[number];

export type SignaturePoint = { x: number; y: number };

export type SignatureStroke = SignaturePoint[];

export type EcmrSignature = {
  role: SignatureRole;
  strokes: SignatureStroke[];
  signedAt: string;
};

export type LocationStamp = {
  lat: number;
  lng: number;
  city: string;
  capturedAt: string;
};

export type FieldNoteStage = 'submission' | SignatureRole;

export type FieldNote = {
  id: string;
  stage: FieldNoteStage;
  at: string;
  text: string;
  photos: string[];
};

export type EcmrOrder = {
  id: string;
  referenceNumber: string;
  officialCmrNumber: string | null;
  activatedAt: string | null;
  immutableAt: string | null;
  legalData: CmrLegalData;
  truckLicensePlate: string;
  trailerLicensePlate: string;
  driverName: string;
  status: EcmrStatus;
  cargoDetails: string;
  timestamp: string;
  documentUrls: string[];
  history: EcmrHistoryEntry[];
  approvedAt: string | null;
  signatures: EcmrSignature[];
  locationStamp: LocationStamp | null;
  fieldNotes: FieldNote[];
  sealedAt: string | null;
  roadsideVisibleUntil: string | null;
  sealExportHash: string | null;
  verificationCode: string | null;
  /** Set when a PDF export hash was stored on the server (remote e-CMRs). */
  exportHashAt: string | null;
  /** Office user who created this CMR (remote rows). */
  createdByUserId: string | null;
};

export type NewEcmrInput = {
  referenceNumber: string;
  truckLicensePlate: string;
  trailerLicensePlate: string;
  driverName: string;
  cargoDetails: string;
  status: EcmrStatus;
  documentUrls: string[];
  legalData?: CmrLegalData;
};

export function isEcmrStatus(value: unknown): value is EcmrStatus {
  return typeof value === 'string' && (ECMR_STATUSES as readonly string[]).includes(value);
}

export function normalizeOrder(order: EcmrOrder): EcmrOrder {
  return {
    ...order,
    officialCmrNumber: order.officialCmrNumber ?? null,
    activatedAt: order.activatedAt ?? null,
    immutableAt: order.immutableAt ?? null,
    legalData: order.legalData
      ? parseLegalData(order.legalData)
      : emptyLegalData(),
    signatures: Array.isArray(order.signatures) ? order.signatures : [],
    locationStamp: order.locationStamp ?? null,
    fieldNotes: Array.isArray(order.fieldNotes) ? order.fieldNotes : [],
    sealedAt: order.sealedAt ?? null,
    roadsideVisibleUntil: order.roadsideVisibleUntil ?? null,
    sealExportHash: order.sealExportHash ?? null,
    verificationCode: order.verificationCode ?? null,
    exportHashAt: order.exportHashAt ?? null,
    createdByUserId: order.createdByUserId ?? null,
  };
}

export function isEcmrOrder(value: unknown): value is EcmrOrder {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<EcmrOrder>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.referenceNumber === 'string' &&
    typeof candidate.truckLicensePlate === 'string' &&
    typeof candidate.trailerLicensePlate === 'string' &&
    typeof candidate.driverName === 'string' &&
    typeof candidate.cargoDetails === 'string' &&
    typeof candidate.timestamp === 'string' &&
    isEcmrStatus(candidate.status) &&
    Array.isArray(candidate.documentUrls) &&
    Array.isArray(candidate.history)
  );
}
