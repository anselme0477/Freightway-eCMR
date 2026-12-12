import { supabase } from '../../lib/supabase';
import type { Plan } from '../../lib/planConfig';

export type SuperAdminOverview = {
  tenantCount: number;
  activeTrials: number;
  planStart: number;
  planPlus: number;
  planPro: number;
  planEnterprise: number;
  mrrEur: number;
  arrEur: number;
  ecmrTotal: number;
  ecmrSealed: number;
  ecmrSealedPct: number;
  stagingPurgeLastRunAt: string | null;
  stagingPurgeLastCount: number | null;
};

export type SuperAdminLegacyPdfRow = {
  ecmr_id: string;
  reference_number: string;
  official_cmr_number: string | null;
  export_hash_at: string;
  sealed_at: string | null;
  tenant_name: string;
};

export type SuperAdminTenantRow = {
  id: string;
  name: string;
  company_vat: string | null;
  plan: Plan;
  billing_status: string;
  billing_interval: string;
  trial_ends_at: string | null;
  bonus_cmr_credits: number;
  suspended_at: string | null;
  created_at: string;
  usage: Record<string, unknown>;
};

function parseOverview(row: Record<string, unknown>): SuperAdminOverview {
  return {
    tenantCount: Number(row.tenant_count ?? 0),
    activeTrials: Number(row.active_trials ?? 0),
    planStart: Number(row.plan_start ?? 0),
    planPlus: Number(row.plan_plus ?? 0),
    planPro: Number(row.plan_pro ?? 0),
    planEnterprise: Number(row.plan_enterprise ?? 0),
    mrrEur: Number(row.mrr_eur ?? 0),
    arrEur: Number(row.arr_eur ?? 0),
    ecmrTotal: Number(row.ecmr_total ?? 0),
    ecmrSealed: Number(row.ecmr_sealed ?? 0),
    ecmrSealedPct: Number(row.ecmr_sealed_pct ?? 0),
    stagingPurgeLastRunAt: typeof row.staging_purge_last_run_at === 'string' ? row.staging_purge_last_run_at : null,
    stagingPurgeLastCount:
      row.staging_purge_last_count === null || row.staging_purge_last_count === undefined
        ? null
        : Number(row.staging_purge_last_count),
  };
}

export async function fetchSuperAdminOverview(): Promise<SuperAdminOverview> {
  const { data, error } = await supabase.rpc('super_admin_overview');
  if (error) throw error;
  return parseOverview((data ?? {}) as Record<string, unknown>);
}

export async function fetchSuperAdminTenants(search: string): Promise<SuperAdminTenantRow[]> {
  const { data, error } = await supabase.rpc('super_admin_list_tenants', { p_search: search || null });
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as SuperAdminTenantRow[];
}

export async function superAdminUpdateTenant(input: {
  tenantId: string;
  plan?: Plan;
  billingStatus?: string;
  extendTrialDays?: number;
  bonusCmr?: number;
  suspended?: boolean;
}): Promise<void> {
  const { error } = await supabase.rpc('super_admin_update_tenant', {
    p_tenant_id: input.tenantId,
    p_plan: input.plan ?? null,
    p_billing_status: input.billingStatus ?? null,
    p_extend_trial_days: input.extendTrialDays ?? null,
    p_bonus_cmr: input.bonusCmr ?? null,
    p_suspended: input.suspended ?? null,
  });
  if (error) throw error;
}

export async function fetchSuperAdminPayments(): Promise<unknown[]> {
  const { data, error } = await supabase.rpc('super_admin_recent_payments');
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function fetchSuperAdminIntegrationFailures(): Promise<unknown[]> {
  const { data, error } = await supabase.rpc('super_admin_integration_failures');
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function fetchSuperAdminLegacyPdfExports(limit = 100): Promise<SuperAdminLegacyPdfRow[]> {
  const { data, error } = await supabase.rpc('super_admin_list_legacy_pdf_exports', { p_limit: limit });
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as SuperAdminLegacyPdfRow[];
}