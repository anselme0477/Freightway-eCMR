import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { fetchTenantArchiveSettings, usesGdprStaging } from '../storage/tenantArchive';
import { parseLegalData, type CmrLegalData } from './cmrLegal';
import { normalizeEcmrStatus } from './statusNormalize';
import {
  type EcmrOrder,
  type EcmrSignature,
  type EcmrStatus,
  type LocationStamp,
  type SignaturePoint,
  type SignatureRole,
  type SignatureStroke,
} from './types';

export type EcmrRow = {
  id: string;
  tenant_id: string;
  created_at: string;
  updated_at: string | null;
  approved_at: string | null;
  official_cmr_number: string | null;
  activated_at: string | null;
  immutable_at: string | null;
  reference_number: string;
  truck_license_plate: string;
  trailer_license_plate: string;
  driver_name: string;
  status: EcmrStatus;
  cargo_details: string | null;
  document_url: string | null;
  location_lat: number | null;
  location_lng: number | null;
  signature_shipper: string | null;
  signature_carrier: string | null;
  signature_consignee: string | null;
  legal_data: unknown;
  sealed_at: string | null;
  roadside_visible_until: string | null;
  seal_export_hash: string | null;
  verification_code: string | null;
  export_hash_at: string | null;
};

export type EcmrInsert = Pick<
  EcmrRow,
  | 'tenant_id'
  | 'reference_number'
  | 'truck_license_plate'
  | 'trailer_license_plate'
  | 'driver_name'
  | 'status'
  | 'cargo_details'
  | 'document_url'
  | 'location_lat'
  | 'location_lng'
  | 'legal_data'
>;

const ECMR_COLUMNS =
  'id, tenant_id, created_at, updated_at, approved_at, official_cmr_number, activated_at, immutable_at, reference_number, truck_license_plate, trailer_license_plate, driver_name, status, cargo_details, document_url, location_lat, location_lng, signature_shipper, signature_carrier, signature_consignee, legal_data, sealed_at, roadside_visible_until, seal_export_hash, verification_code, export_hash_at';

const REMOTE_ECMR_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True when the id is a Postgres row id (not local demo / client-only ids like `seed-ecmr-5`). */
export function isRemoteEcmrId(id: string): boolean {
  return REMOTE_ECMR_ID.test(id);
}

export function toEcmrInsert(
  tenantId: string,
  order: Pick<
    EcmrOrder,
    | 'referenceNumber'
    | 'truckLicensePlate'
    | 'trailerLicensePlate'
    | 'driverName'
    | 'status'
    | 'cargoDetails'
    | 'locationStamp'
    | 'legalData'
  >,
  documentUrl: string | null,
): EcmrInsert {
  return {
    tenant_id: tenantId,
    document_url: documentUrl,
    legal_data: order.legalData,
    reference_number: order.referenceNumber,
    truck_license_plate: order.truckLicensePlate,
    trailer_license_plate: order.trailerLicensePlate,
    driver_name: order.driverName,
    status: order.status,
    cargo_details: order.cargoDetails || null,
    location_lat: order.locationStamp?.lat ?? null,
    location_lng: order.locationStamp?.lng ?? null,
  };
}

export function coerceEcmrRow(value: unknown): EcmrRow | null {
  if (typeof value !== 'object' || value === null) return null;
  const row = value as Partial<EcmrRow>;
  const status = normalizeEcmrStatus(row.status);
  if (
    typeof row.id !== 'string' ||
    typeof row.tenant_id !== 'string' ||
    typeof row.created_at !== 'string' ||
    (row.updated_at !== null && row.updated_at !== undefined && typeof row.updated_at !== 'string') ||
    (row.approved_at !== null && row.approved_at !== undefined && typeof row.approved_at !== 'string') ||
    typeof row.reference_number !== 'string' ||
    typeof row.truck_license_plate !== 'string' ||
    typeof row.trailer_license_plate !== 'string' ||
    typeof row.driver_name !== 'string' ||
    !status
  ) {
    return null;
  }
  return { ...(row as EcmrRow), status };
}

export function isEcmrRow(value: unknown): value is EcmrRow {
  return coerceEcmrRow(value) !== null;
}

export function mergeRowIntoOrder(row: EcmrRow, existing: EcmrOrder | undefined): EcmrOrder {
  if (!existing) return rowToOrder(row);
  const statusChanged = existing.status !== row.status;
  const locationStamp = locationFromRow(row, existing.locationStamp);
  return {
    ...existing,
    id: row.id,
    referenceNumber: row.reference_number,
    officialCmrNumber: row.official_cmr_number ?? existing.officialCmrNumber,
    activatedAt: row.activated_at ?? existing.activatedAt,
    immutableAt: row.immutable_at ?? existing.immutableAt,
    legalData: parseLegalData(row.legal_data ?? existing.legalData),
    truckLicensePlate: row.truck_license_plate,
    trailerLicensePlate: row.trailer_license_plate,
    driverName: row.driver_name,
    status: row.status,
    cargoDetails: row.cargo_details ?? '',
    documentUrls: row.document_url ? [row.document_url] : [],
    approvedAt: row.approved_at,
    signatures: signaturesFromRow(row),
    locationStamp,
    sealedAt: row.sealed_at ?? existing.sealedAt,
    roadsideVisibleUntil: row.roadside_visible_until ?? existing.roadsideVisibleUntil,
    sealExportHash: row.seal_export_hash ?? existing.sealExportHash,
    verificationCode: row.verification_code ?? existing.verificationCode,
    exportHashAt: row.export_hash_at ?? existing.exportHashAt,
    history: statusChanged
      ? [...existing.history, { status: row.status, at: row.updated_at ?? new Date().toISOString(), source: 'driver' }]
      : existing.history,
  };
}

export async function duplicateEcmr(id: string): Promise<EcmrRow> {
  const { data, error } = await supabase.rpc('duplicate_ecmr', { p_ecmr_id: id });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  const coerced = coerceEcmrRow(row);
  if (!coerced) throw new Error('Unexpected e-CMR duplicate response');
  return coerced;
}

export async function updateEcmrDraft(
  id: string,
  patch: {
    referenceNumber: string;
    truckLicensePlate: string;
    trailerLicensePlate: string;
    driverName: string;
    cargoDetails: string;
    status: EcmrOrder['status'];
    legalData: CmrLegalData;
  },
): Promise<EcmrRow> {
  const { data, error } = await supabase
    .from('ecmrs')
    .update({
      reference_number: patch.referenceNumber,
      truck_license_plate: patch.truckLicensePlate,
      trailer_license_plate: patch.trailerLicensePlate,
      driver_name: patch.driverName,
      cargo_details: patch.cargoDetails,
      status: patch.status,
      legal_data: patch.legalData,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(ECMR_COLUMNS)
    .single();
  if (error) throw error;
  const updated = coerceEcmrRow(data);
  if (!updated) throw new Error('Unexpected e-CMR update response');
  return updated;
}

export async function activateEcmr(id: string): Promise<EcmrRow> {
  const { data, error } = await supabase.rpc('activate_ecmr', { p_ecmr_id: id });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  const activated = coerceEcmrRow(row);
  if (!activated) throw new Error('Unexpected e-CMR activation response');
  return activated;
}

export function rowToOrder(row: EcmrRow): EcmrOrder {
  return {
    id: row.id,
    referenceNumber: row.reference_number,
    officialCmrNumber: row.official_cmr_number,
    activatedAt: row.activated_at,
    immutableAt: row.immutable_at,
    legalData: parseLegalData(row.legal_data),
    truckLicensePlate: row.truck_license_plate,
    trailerLicensePlate: row.trailer_license_plate,
    driverName: row.driver_name,
    status: row.status,
    cargoDetails: row.cargo_details ?? '',
    timestamp: row.created_at,
    documentUrls: row.document_url ? [row.document_url] : [],
    history: [{ status: row.status, at: row.created_at, source: 'driver' }],
    approvedAt: row.approved_at,
    signatures: signaturesFromRow(row),
    locationStamp: locationFromRow(row, null),
    fieldNotes: [],
    sealedAt: row.sealed_at ?? null,
    roadsideVisibleUntil: row.roadside_visible_until ?? null,
    sealExportHash: row.seal_export_hash ?? null,
    verificationCode: row.verification_code ?? null,
    exportHashAt: row.export_hash_at ?? null,
  };
}

export async function uploadEcmrPhoto(file: File, tenantId: string, ecmrId?: string): Promise<string> {
  const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : file.type === 'application/pdf' ? 'pdf' : 'jpg';
  const settings = await fetchTenantArchiveSettings();

  if (!usesGdprStaging(settings.archiveMode)) {
    const path = `${crypto.randomUUID()}.${extension}`;
    const bucket = supabase.storage.from('ecmr-photos');
    const { error } = await bucket.upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    return bucket.getPublicUrl(path).data.publicUrl;
  }

  const path = `${tenantId}/${crypto.randomUUID()}.${extension}`;
  const bucket = supabase.storage.from('ecmr-staging');
  const { error } = await bucket.upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  const { data: ref, error: registerError } = await supabase.rpc('register_ecmr_staging_file', {
    p_tenant_id: tenantId,
    p_object_path: path,
    p_kind: 'driver_photo',
    p_ecmr_id: ecmrId ?? null,
  });
  if (registerError) throw registerError;
  return typeof ref === 'string' ? ref : `freightway-staging:ecmr-staging/${path}`;
}

export async function insertEcmr(insert: EcmrInsert): Promise<EcmrRow> {
  const { data, error } = await supabase.from('ecmrs').insert(insert).select(ECMR_COLUMNS).single();
  if (error) throw error;
  const inserted = coerceEcmrRow(data);
  if (!inserted) throw new Error('Unexpected e-CMR response');
  return inserted;
}

export async function updateEcmrStatus(id: string, status: EcmrStatus): Promise<void> {
  const { data, error } = await supabase
    .from('ecmrs')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('e-CMR not found');
}

export async function saveEcmrSignature(id: string, signature: EcmrSignature, location: LocationStamp | null): Promise<EcmrRow> {
  const { data, error } = await supabase.rpc('save_ecmr_signature', {
    p_ecmr_id: id,
    p_role: signature.role,
    p_signature: signature,
    p_location_lat: location?.lat ?? null,
    p_location_lng: location?.lng ?? null,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  const signed = coerceEcmrRow(row);
  if (!signed) throw new Error('Unexpected e-CMR signature response');
  return signed;
}

export async function approveEcmr(id: string): Promise<EcmrRow> {
  const { data, error } = await supabase.rpc('approve_ecmr', { p_ecmr_id: id });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  const approved = coerceEcmrRow(row);
  if (!approved) throw new Error('Unexpected e-CMR approval response');
  return approved;
}

export async function fetchEcmrs(): Promise<EcmrRow[]> {
  const { data, error } = await supabase.from('ecmrs').select(ECMR_COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(coerceEcmrRow).filter((row): row is EcmrRow => row !== null);
}

export async function fetchMyDriverEcmrs(): Promise<EcmrRow[]> {
  const { data, error } = await supabase.rpc('list_my_driver_ecmrs');
  if (error) throw error;
  const rows = Array.isArray(data) ? data : data ? [data] : [];
  return rows.map(coerceEcmrRow).filter((row): row is EcmrRow => row !== null);
}

export async function completeDriverDuty(ecmrId: string): Promise<void> {
  const { error } = await supabase.rpc('complete_driver_duty', { p_ecmr_id: ecmrId });
  if (error) throw error;
}

export type TenantDriverOption = { userId: string; email: string };

export async function fetchTenantDrivers(): Promise<TenantDriverOption[]> {
  const { data, error } = await supabase.rpc('list_tenant_drivers');
  if (error) throw error;
  const rows = Array.isArray(data) ? data : [];
  return rows
    .map((row) => {
      if (typeof row !== 'object' || row === null) return null;
      const entry = row as { user_id?: string; email?: string };
      if (typeof entry.user_id !== 'string' || typeof entry.email !== 'string') return null;
      return { userId: entry.user_id, email: entry.email };
    })
    .filter((row): row is TenantDriverOption => row !== null);
}

export type EcmrAssignmentInfo = {
  driverUserId: string;
  driverEmail: string;
  assignedAt: string;
  dutyCompletedAt: string | null;
};

export async function fetchEcmrDriverAssignment(ecmrId: string): Promise<EcmrAssignmentInfo | null> {
  const { data, error } = await supabase.rpc('get_ecmr_driver_assignment', { p_ecmr_id: ecmrId });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (typeof row !== 'object' || row === null) return null;
  const entry = row as {
    driver_user_id?: string;
    driver_email?: string;
    assigned_at?: string;
    duty_completed_at?: string | null;
  };
  if (typeof entry.driver_user_id !== 'string' || typeof entry.driver_email !== 'string') return null;
  return {
    driverUserId: entry.driver_user_id,
    driverEmail: entry.driver_email,
    assignedAt: entry.assigned_at ?? '',
    dutyCompletedAt: entry.duty_completed_at ?? null,
  };
}

export async function assignEcmrToDriver(ecmrId: string, driverUserId: string): Promise<void> {
  const { error } = await supabase.rpc('assign_ecmr_to_driver', {
    p_ecmr_id: ecmrId,
    p_driver_user_id: driverUserId,
  });
  if (error) throw error;
}

export function subscribeToDriverAssignments(onChange: () => void, onError: () => void): RealtimeChannel {
  return supabase
    .channel('driver-assignments')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ecmr_driver_assignments' },
      () => onChange(),
    )
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onError();
    });
}

export function subscribeToEcmrs(onRow: (row: EcmrRow) => void, onError: () => void): RealtimeChannel {
  return supabase
    .channel('ecmrs-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ecmrs' }, (payload) => {
      const live = coerceEcmrRow(payload.new);
      if (live) onRow(live);
    })
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onError();
    });
}

function signaturesFromRow(row: EcmrRow): EcmrSignature[] {
  return [
    parseStoredSignature(row.signature_shipper, 'shipper'),
    parseStoredSignature(row.signature_carrier, 'carrier'),
    parseStoredSignature(row.signature_consignee, 'consignee'),
  ].filter((signature): signature is EcmrSignature => signature !== null);
}

function parseStoredSignature(value: string | null, role: SignatureRole): EcmrSignature | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const candidate = parsed as Partial<EcmrSignature>;
    if (candidate.role !== role || typeof candidate.signedAt !== 'string' || !isSignatureStrokeList(candidate.strokes)) return null;
    return { role, signedAt: candidate.signedAt, strokes: candidate.strokes };
  } catch {
    return null;
  }
}

function isSignatureStrokeList(value: unknown): value is SignatureStroke[] {
  return Array.isArray(value) && value.length > 0 && value.every(isSignatureStroke);
}

function isSignatureStroke(value: unknown): value is SignatureStroke {
  return Array.isArray(value) && value.length > 0 && value.every(isSignaturePoint);
}

function isSignaturePoint(value: unknown): value is SignaturePoint {
  if (typeof value !== 'object' || value === null) return false;
  const point = value as Partial<SignaturePoint>;
  return typeof point.x === 'number' && typeof point.y === 'number';
}

function locationFromRow(row: EcmrRow, existing: LocationStamp | null): LocationStamp | null {
  if (row.location_lat === null || row.location_lng === null) return null;
  return {
    lat: row.location_lat,
    lng: row.location_lng,
    city: existing?.city ?? '',
    capturedAt: row.updated_at ?? row.created_at,
  };
}
