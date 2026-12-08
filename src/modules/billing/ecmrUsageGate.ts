import { supabase } from '../../lib/supabase';

export async function assertCanCreateEcmr(): Promise<void> {
  const { data, error } = await supabase.rpc('check_tenant_can_create_ecmr');
  if (error) {
    /* pre-migration: allow */
    return;
  }
  const row = (data ?? {}) as { allowed?: boolean; reason?: string; limit?: number };
  if (row.allowed === false) {
    if (row.reason === 'annual_cmr_cap' || row.reason === 'trial_cmr_cap') {
      throw new Error(`CMR limit reached (${row.limit ?? ''}). Purchase an add-on bundle or upgrade your plan.`);
    }
    if (row.reason === 'suspended') {
      throw new Error('Account suspended. Contact support.');
    }
    throw new Error('Cannot create e-CMR on current plan.');
  }
}