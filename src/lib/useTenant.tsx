import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './AuthProvider';
import { supabase } from './supabase';
import { normalizePlan, type Plan } from './planConfig';

export type { Plan };
export type AppRole = 'owner' | 'dispatcher' | 'driver';

export type Tenant = {
  id: string;
  name: string;
  slug: string | null;
  plan: Plan;
  billingStatus: string;
  trialEndsAt: string | null;
};

type TenantValue = {
  tenant: Tenant | null;
  role: AppRole | null;
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
};

const TenantContext = createContext<TenantValue | null>(null);

export function TenantProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setTenant(null);
      setRole(null);
      setError(false);
      setLoading(false);
      return;
    }

    await supabase.rpc('ensure_profile');

    const membership = await resolveActiveMembership(authData.user.id);
    const tenantId = membership?.tenantId ?? null;
    const membershipRole = membership?.role ?? null;

    if (!tenantId || !membershipRole) {
      setTenant(null);
      setRole(null);
      setError(false);
      setLoading(false);
      return;
    }

    const { data, error: queryError } = await supabase
      .from('tenants')
      .select('id, name, slug, plan, billing_status, trial_ends_at')
      .eq('id', tenantId)
      .maybeSingle();

    if (queryError || !data) {
      setTenant(null);
      setRole(null);
      setError(true);
      setLoading(false);
      return;
    }
    const row = data as {
      id: string;
      name: string;
      slug: string | null;
      plan: string;
      billing_status: string;
      trial_ends_at: string | null;
    };
    setTenant({
      id: row.id,
      name: row.name,
      slug: row.slug,
      plan: normalizePlan(row.plan),
      billingStatus: row.billing_status ?? 'active',
      trialEndsAt: row.trial_ends_at,
    });
    setRole(membershipRole);
    setError(false);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, user?.id]);

  return <TenantContext.Provider value={{ tenant, role, loading, error, refresh }}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (!context) throw new Error('useTenant must be used inside TenantProvider');
  return context;
}

async function resolveActiveMembership(userId: string): Promise<{ tenantId: string; role: AppRole } | null> {
  const { data: ctxRows, error: ctxError } = await supabase.rpc('get_my_app_context');
  if (!ctxError && ctxRows) {
    const row = Array.isArray(ctxRows) ? ctxRows[0] : ctxRows;
    if (row && typeof row === 'object') {
      const entry = row as { tenant_id?: string; role?: string };
      if (entry.tenant_id && entry.role) {
        return { tenantId: entry.tenant_id, role: entry.role as AppRole };
      }
    }
  }

  const { data: rows, error } = await supabase
    .from('tenant_memberships')
    .select('role, tenant_id, created_at')
    .eq('user_id', userId)
    .eq('status', 'active')
    .is('revoked_at', null)
    .order('created_at', { ascending: false });

  if (error || !rows?.length) return null;
  const driverRow = rows.find((row) => row.role === 'driver');
  const pick = driverRow ?? rows[0];
  if (!pick?.tenant_id || !pick.role) return null;
  return { tenantId: pick.tenant_id, role: pick.role as AppRole };
}

export { isModuleAllowed } from './planFeatures';