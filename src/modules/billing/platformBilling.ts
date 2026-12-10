import { supabase } from '../../lib/supabase';

export type PlatformInvoiceRow = {
  id: string;
  stripe_invoice_id: string;
  plan: string | null;
  billing_interval: string | null;
  amount_excl_eur: number | null;
  amount_incl_eur: number | null;
  vat_amount_eur: number | null;
  currency: string;
  has_ubl: boolean;
  peppol_status: string;
  created_at: string;
};

export async function fetchMyPlatformInvoices(): Promise<PlatformInvoiceRow[]> {
  const { data, error } = await supabase.rpc('list_my_platform_invoices');
  if (error) throw error;
  return Array.isArray(data) ? (data as PlatformInvoiceRow[]) : [];
}

export async function downloadPlatformInvoiceUbl(invoiceId: string): Promise<void> {
  const { data, error } = await supabase.rpc('create_platform_invoice_ubl_download', {
    p_invoice_id: invoiceId,
  });
  if (error) throw error;
  const path = typeof data === 'object' && data && 'path' in data ? String((data as { path: string }).path) : '';
  if (!path) throw new Error('Missing storage path');

  const { data: file, error: dlError } = await supabase.storage.from('platform-invoices').download(path);
  if (dlError || !file) throw dlError ?? new Error('Download failed');

  const blob = file;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = path.split('/').pop() ?? 'freightway-invoice.xml';
  link.click();
  URL.revokeObjectURL(url);
}

export async function fetchSuperAdminAccountingExport(days = 90): Promise<unknown[]> {
  const { data, error } = await supabase.rpc('super_admin_accounting_export', { p_days: days });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}