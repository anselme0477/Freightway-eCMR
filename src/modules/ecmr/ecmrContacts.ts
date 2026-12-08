import { supabase } from '../../lib/supabase';
import type { EmailRecipientRole, EmailShareResult } from './ecmrEmailShare';

export type EcmrEmailContact = {
  id: string;
  role: EmailRecipientRole;
  email: string;
  label: string;
  lastUsedAt: string;
};

function toContact(row: { id: string; role: string; email: string; label: string; last_used_at: string }): EcmrEmailContact {
  return {
    id: row.id,
    role: row.role === 'carrier' ? 'carrier' : 'consignee',
    email: row.email,
    label: row.label,
    lastUsedAt: row.last_used_at,
  };
}

export async function fetchEcmrEmailContacts(role: EmailRecipientRole): Promise<EcmrEmailContact[]> {
  const { data, error } = await supabase
    .from('ecmr_email_contacts')
    .select('id, role, email, label, last_used_at')
    .eq('role', role)
    .order('last_used_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return (Array.isArray(data) ? data : []).map(toContact);
}

export async function saveEcmrEmailContact(
  tenantId: string,
  role: EmailRecipientRole,
  email: string,
  label: string,
): Promise<EcmrEmailContact> {
  const { data, error } = await supabase
    .from('ecmr_email_contacts')
    .insert({ tenant_id: tenantId, role, email, label })
    .select('id, role, email, label, last_used_at')
    .single();
  if (error) throw error;
  return toContact(data);
}

export async function deleteEcmrEmailContact(id: string): Promise<void> {
  const { error } = await supabase.from('ecmr_email_contacts').delete().eq('id', id);
  if (error) throw error;
}

export async function touchEcmrEmailContact(id: string): Promise<void> {
  const { error } = await supabase.rpc('touch_ecmr_email_contact', { p_contact_id: id });
  if (error) throw error;
}

export type EcmrEmailLogEntry = {
  id: string;
  referenceNumber: string;
  recipientRole: EmailRecipientRole;
  recipientEmail: string;
  deliveryStatus: EmailShareResult;
  sentAt: string;
};

function toLogEntry(row: {
  id: string;
  reference_number: string;
  recipient_role: string;
  recipient_email: string;
  delivery_status: string;
  sent_at: string;
}): EcmrEmailLogEntry {
  return {
    id: row.id,
    referenceNumber: row.reference_number,
    recipientRole: row.recipient_role === 'carrier' ? 'carrier' : 'consignee',
    recipientEmail: row.recipient_email,
    deliveryStatus: row.delivery_status === 'draft' ? 'draft' : 'shared',
    sentAt: row.sent_at,
  };
}

export async function fetchEcmrEmailLog(limit = 30): Promise<EcmrEmailLogEntry[]> {
  const { data, error } = await supabase
    .from('ecmr_email_log')
    .select('id, reference_number, recipient_role, recipient_email, delivery_status, sent_at')
    .order('sent_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (Array.isArray(data) ? data : []).map(toLogEntry);
}

export async function logEcmrEmailSent(entry: {
  tenantId: string;
  ecmrId: string | null;
  referenceNumber: string;
  recipientRole: EmailRecipientRole;
  recipientEmail: string;
  deliveryStatus: EmailShareResult;
}): Promise<void> {
  const { error } = await supabase.from('ecmr_email_log').insert({
    tenant_id: entry.tenantId,
    ecmr_id: entry.ecmrId,
    reference_number: entry.referenceNumber,
    recipient_role: entry.recipientRole,
    recipient_email: entry.recipientEmail,
    delivery_status: entry.deliveryStatus,
  });
  if (error) throw error;
}
