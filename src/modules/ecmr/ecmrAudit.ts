import { supabase } from '../../lib/supabase';
import { getAuditDeviceId, getAuditUserAgent } from './auditDevice';
import type { SignatureRole } from './types';

export type AuditEvent =
  | 'submission'
  | 'arrived_loading'
  | 'arrived_unloading'
  | 'signature'
  | 'sealed'
  | 'created'
  | 'assigned'
  | 'status_changed';

export type EcmrAuditInput = {
  tenantId: string;
  ecmrId: string | null;
  referenceNumber: string;
  event: AuditEvent;
  role: SignatureRole | null;
  latitude: number | null;
  longitude: number | null;
  accuracyM: number | null;
  capturedAt: string;
};

export type EcmrAuditLogRow = {
  id: string;
  event: AuditEvent;
  role: SignatureRole | null;
  latitude: number | null;
  longitude: number | null;
  accuracyM: number | null;
  capturedAt: string;
  payloadHash: string | null;
  chainHash: string | null;
  clientIp: string | null;
  deviceId: string | null;
};

export async function insertEcmrAuditLog(entry: EcmrAuditInput): Promise<void> {
  const { error } = await supabase.rpc('log_ecmr_audit_event', {
    p_tenant_id: entry.tenantId,
    p_ecmr_id: entry.ecmrId,
    p_reference_number: entry.referenceNumber,
    p_event: entry.event,
    p_role: entry.role,
    p_latitude: entry.latitude,
    p_longitude: entry.longitude,
    p_accuracy_m: entry.accuracyM,
    p_captured_at: entry.capturedAt,
    p_user_agent: getAuditUserAgent(),
    p_device_id: getAuditDeviceId(),
  });
  if (error) throw error;
}

export async function fetchEcmrAuditLogs(referenceNumber: string): Promise<number> {
  const { data, error, count } = await supabase
    .from('ecmr_audit_logs')
    .select('id', { count: 'exact' })
    .eq('reference_number', referenceNumber);
  if (error) throw error;
  return count ?? (Array.isArray(data) ? data.length : 0);
}

export async function fetchEcmrAuditTrail(referenceNumber: string): Promise<EcmrAuditLogRow[]> {
  const { data, error } = await supabase
    .from('ecmr_audit_logs')
    .select(
      'id, event, role, latitude, longitude, accuracy_m, captured_at, payload_hash, chain_hash, client_ip, device_id',
    )
    .eq('reference_number', referenceNumber)
    .order('captured_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    event: row.event as AuditEvent,
    role: row.role as SignatureRole | null,
    latitude: row.latitude,
    longitude: row.longitude,
    accuracyM: row.accuracy_m,
    capturedAt: row.captured_at,
    payloadHash: row.payload_hash,
    chainHash: row.chain_hash,
    clientIp: row.client_ip,
    deviceId: row.device_id,
  }));
}