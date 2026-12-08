import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

export type Plan = 'starter' | 'professional' | 'enterprise';
export type AppRole = 'owner' | 'dispatcher' | 'driver';

export type Tenant = {
  id: string;
  name: string;
  slug: string | null;
  plan: Plan;
};

type TenantValue = {
  tenant: Tenant | null;
  role: AppRole | null;
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  setPlan: (plan: Plan) => Promise<void>;
};

const TenantContext = createContext<TenantValue | null>(null);

export function TenantProvider({ children }: { children: ReactNode }) {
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

    const { data: membership, error: membershipError } = await supabase
      .from('tenant_memberships')
      .select('role, tenant_id')
      .eq('user_id', authData.user.id)
      .maybeSingle();

    if (membershipError || !membership) {
      setTenant(null);
      setRole(null);
      setError(false);
      setLoading(false);
      return;
    }

    const { data, error: queryError } = await supabase
      .from('tenants')
      .select('id, name, slug, plan')
      .eq('id', membership.tenant_id)
      .maybeSingle();

    if (queryError || !data) {
      setTenant(null);
      setRole(null);
      setError(true);
      setLoading(false);
      return;
    }
    setTenant(data as Tenant);
    setRole(membership.role as AppRole);
    setError(false);
    setLoading(false);
  }, []);

  const setPlan = useCallback(async (plan: Plan) => {
    const { error: rpcError } = await supabase.rpc('set_plan', { p_plan: plan });
    if (rpcError) throw rpcError;
    setTenant((current) => (current ? { ...current, plan } : current));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <TenantContext.Provider value={{ tenant, role, loading, error, refresh, setPlan }}>
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (!context) throw new Error('useTenant must be used inside TenantProvider');
  return context;
}

export const PLAN_ORDER: Plan[] = ['starter', 'professional', 'enterprise'];

export function isModuleAllowed(module: 'trips' | 'driver' | 'dashboard' | 'esg' | 'whistleblower', plan: Plan): boolean {
  switch (module) {
    case 'trips':
    case 'driver':
    case 'dashboard':
      return true;
    case 'esg':
      return plan === 'professional' || plan === 'enterprise';
    case 'whistleblower':
      return plan === 'enterprise';
  }
}
