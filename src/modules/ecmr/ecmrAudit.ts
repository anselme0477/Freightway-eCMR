import { supabase } from '../../lib/supabase';
import type { SignatureRole } from './types';

export type AuditEvent = 'submission' | 'arrived_loading' | 'arrived_unloading' | 'signature';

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

export async function insertEcmrAuditLog(entry: EcmrAuditInput): Promise<void> {
  const { error } = await supabase.from('ecmr_audit_logs').insert({
    tenant_id: entry.tenantId,
    ecmr_id: entry.ecmrId,
    reference_number: entry.referenceNumber,
    event: entry.event,
    role: entry.role,
    latitude: entry.latitude,
    longitude: entry.longitude,
    accuracy_m: entry.accuracyM,
    captured_at: entry.capturedAt,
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
