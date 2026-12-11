import { supabase } from '../../lib/supabase';
import { normalizeExportHashHex } from '../ecmr/ecmrDocumentHash';
import { normalizeEcmrStatus } from '../ecmr/statusNormalize';

export type PublicTrackMode = 'live' | 'sealed_expired';

export type PublicTrackResultLive = {
  found: true;
  mode: 'live';
  referenceNumber: string;
  officialCmrNumber: string | null;
  status: string;
  createdAt: string;
  updatedAt: string | null;
  activatedAt: string | null;
  immutableAt: string | null;
  truckLicensePlate: string;
  placeOfDelivery: string;
  hasShipperSignature: boolean;
  hasCarrierSignature: boolean;
  hasConsigneeSignature: boolean;
  exportHashPrefix: string;
  sealedAt: string | null;
  roadsideVisibleUntil: string | null;
};

export type PublicTrackResultExpired = {
  found: true;
  mode: 'sealed_expired';
  referenceNumber: string;
  officialCmrNumber: string | null;
  sealedAt: string;
  exportHashPrefix: string;
};

export type PublicTrackResult = PublicTrackResultLive | PublicTrackResultExpired;

export type PublicVerifyResult = {
  found: boolean;
  valid: boolean;
  referenceNumber?: string;
  officialCmrNumber?: string | null;
  exportHashAt?: string | null;
  hasExportHash?: boolean;
  error?: string;
};

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export class PublicRateLimitedError extends Error {
  constructor() {
    super('rate_limited');
    this.name = 'PublicRateLimitedError';
  }
}

function assertNotRateLimited(data: unknown): void {
  if (typeof data === 'object' && data !== null && (data as { error?: string }).error === 'rate_limited') {
    throw new PublicRateLimitedError();
  }
}

function mapPublicTrackPayload(data: unknown): PublicTrackResult | null {
  assertNotRateLimited(data);
  if (typeof data !== 'object' || data === null || !(data as { found?: boolean }).found) return null;
  const row = data as Record<string, unknown>;
  const mode = row.mode === 'sealed_expired' ? 'sealed_expired' : 'live';

  if (mode === 'sealed_expired') {
    return {
      found: true,
      mode: 'sealed_expired',
      referenceNumber: asString(row.reference_number),
      officialCmrNumber: typeof row.official_cmr_number === 'string' ? row.official_cmr_number : null,
      sealedAt: asString(row.sealed_at),
      exportHashPrefix: asString(row.export_hash_prefix),
    };
  }

  const status = normalizeEcmrStatus(row.status) ?? asString(row.status);
  return {
    found: true,
    mode: 'live',
    referenceNumber: asString(row.reference_number),
    officialCmrNumber: typeof row.official_cmr_number === 'string' ? row.official_cmr_number : null,
    status,
    createdAt: asString(row.created_at),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    activatedAt: typeof row.activated_at === 'string' ? row.activated_at : null,
    immutableAt: typeof row.immutable_at === 'string' ? row.immutable_at : null,
    truckLicensePlate: asString(row.truck_license_plate),
    placeOfDelivery: asString(row.place_of_delivery),
    hasShipperSignature: row.has_shipper_signature === true,
    hasCarrierSignature: row.has_carrier_signature === true,
    hasConsigneeSignature: row.has_consignee_signature === true,
    exportHashPrefix: asString(row.export_hash_prefix),
    sealedAt: typeof row.sealed_at === 'string' ? row.sealed_at : null,
    roadsideVisibleUntil: typeof row.roadside_visible_until === 'string' ? row.roadside_visible_until : null,
  };
}

export async function fetchPublicTrack(lookup: string): Promise<PublicTrackResult | null> {
  const { data, error } = await supabase.rpc('public_track_ecmr', { p_lookup: lookup.trim() });
  if (error) throw error;
  return mapPublicTrackPayload(data);
}

export async function fetchPublicTrackByCode(code: string): Promise<PublicTrackResult | null> {
  const { data, error } = await supabase.rpc('public_lookup_by_code', { p_code: code.trim() });
  if (error) throw error;
  return mapPublicTrackPayload(data);
}

export async function fetchPublicVerify(lookup: string, exportHash: string): Promise<PublicVerifyResult> {
  const { data, error } = await supabase.rpc('public_verify_ecmr', {
    p_lookup: lookup.trim(),
    p_export_hash: normalizeExportHashHex(exportHash),
  });
  if (error) throw error;
  assertNotRateLimited(data);
  if (typeof data !== 'object' || data === null) return { found: false, valid: false };
  const row = data as Record<string, unknown>;
  return {
    found: row.found === true,
    valid: row.valid === true,
    referenceNumber: typeof row.reference_number === 'string' ? row.reference_number : undefined,
    officialCmrNumber:
      typeof row.official_cmr_number === 'string' ? row.official_cmr_number : row.official_cmr_number === null ? null : undefined,
    exportHashAt: typeof row.export_hash_at === 'string' ? row.export_hash_at : row.export_hash_at === null ? null : undefined,
    hasExportHash: row.has_export_hash === true,
    error: typeof row.error === 'string' ? row.error : undefined,
  };
}