import { supabase } from '../../lib/supabase';
import { isStagingDocumentRef, resolveDocumentUrl } from './documentUrl';
import type { EcmrOrder } from '../ecmr/types';

async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function deliverEcmrArchiveWebhook(order: EcmrOrder, exportHash: string): Promise<void> {
  if (!order.id) return;
  const { data, error } = await supabase.rpc('get_ecmr_archive_webhook_config', { p_ecmr_id: order.id });
  if (error || !data || typeof data !== 'object') return;

  const cfg = data as Record<string, unknown>;
  const webhookUrl = typeof cfg.webhook_url === 'string' ? cfg.webhook_url : '';
  const webhookSecret = typeof cfg.webhook_secret === 'string' ? cfg.webhook_secret : '';
  if (!webhookUrl) return;

  let documentSignedUrl: string | null = null;
  const rawDoc = typeof cfg.document_url === 'string' ? cfg.document_url : order.documentUrls[0];
  if (rawDoc) {
    try {
      documentSignedUrl = isStagingDocumentRef(rawDoc) ? await resolveDocumentUrl(rawDoc) : rawDoc;
    } catch {
      documentSignedUrl = null;
    }
  }

  const payload = {
    event: 'ecmr.archived',
    reference_number: order.referenceNumber,
    official_cmr_number: order.officialCmrNumber,
    export_hash: exportHash,
    immutable_at: order.immutableAt,
    document_signed_url: documentSignedUrl,
    generated_at: new Date().toISOString(),
  };
  const body = JSON.stringify(payload);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (webhookSecret) {
    headers['X-Freightway-Signature'] = await hmacSha256Hex(webhookSecret, body);
  }

  try {
    const response = await fetch(webhookUrl, { method: 'POST', headers, body });
    if (!response.ok) {
      throw new Error(`Webhook returned ${response.status}`);
    }
    await supabase.rpc('mark_ecmr_staging_delivered', { p_ecmr_id: order.id });
    await supabase.rpc('log_integration_delivery', {
      p_channel: 'webhook',
      p_ecmr_id: order.id,
      p_status: 'ok',
      p_error_message: null,
    });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Webhook delivery failed';
    await supabase.rpc('log_integration_delivery', {
      p_channel: 'webhook',
      p_ecmr_id: order.id,
      p_status: 'error',
      p_error_message: message,
    });
    throw cause;
  }
}