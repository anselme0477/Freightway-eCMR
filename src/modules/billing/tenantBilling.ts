import { supabase } from '../../lib/supabase';
import { normalizePlan } from '../../lib/planConfig';

export type TenantBillingSettings = {
  companyLegalName: string | null;
  companyVat: string | null;
  bookkeepingEmail: string | null;
  peppolEndpointId: string | null;
  peppolScheme: string;
};

export type TenantBillingUsage = {
  cmrCountYear: number;
  plan: string;
  cmrLimitYear: number;
};

function parseSettings(row: Record<string, unknown>): TenantBillingSettings {
  return {
    companyLegalName: typeof row.company_legal_name === 'string' ? row.company_legal_name : null,
    companyVat: typeof row.company_vat === 'string' ? row.company_vat : null,
    bookkeepingEmail: typeof row.bookkeeping_email === 'string' ? row.bookkeeping_email : null,
    peppolEndpointId: typeof row.peppol_endpoint_id === 'string' ? row.peppol_endpoint_id : null,
    peppolScheme: typeof row.peppol_scheme === 'string' ? row.peppol_scheme : '0208',
  };
}

export async function fetchTenantBillingSettings(): Promise<TenantBillingSettings> {
  const { data, error } = await supabase.rpc('get_tenant_billing_settings');
  if (error) {
    return {
      companyLegalName: null,
      companyVat: null,
      bookkeepingEmail: null,
      peppolEndpointId: null,
      peppolScheme: '0208',
    };
  }
  return parseSettings((data ?? {}) as Record<string, unknown>);
}

export async function saveTenantBillingSettings(input: TenantBillingSettings): Promise<TenantBillingSettings> {
  const { data, error } = await supabase.rpc('save_tenant_billing_settings', {
    p_company_legal_name: input.companyLegalName,
    p_company_vat: input.companyVat,
    p_bookkeeping_email: input.bookkeepingEmail,
    p_peppol_endpoint_id: input.peppolEndpointId,
    p_peppol_scheme: input.peppolScheme,
  });
  if (error) throw error;
  return parseSettings((data ?? {}) as Record<string, unknown>);
}

export async function fetchTenantBillingUsage(): Promise<TenantBillingUsage> {
  const { data, error } = await supabase.rpc('get_tenant_billing_usage');
  if (error) {
    return { cmrCountYear: 0, plan: 'start', cmrLimitYear: 300 };
  }
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    cmrCountYear: typeof row.cmr_count_year === 'number' ? row.cmr_count_year : Number(row.cmr_count_year ?? 0),
    plan: typeof row.plan === 'string' ? normalizePlan(row.plan) : 'start',
    cmrLimitYear: typeof row.cmr_limit_year === 'number' ? row.cmr_limit_year : 300,
  };
}