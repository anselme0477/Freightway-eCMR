import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

export type Plan = 'starter' | 'professional' | 'enterprise';

export type Tenant = {
  id: string;
  name: string;
  slug: string | null;
  plan: Plan;
};

type TenantValue = {
  tenant: Tenant | null;
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  setPlan: (plan: Plan) => Promise<void>;
};

const TenantContext = createContext<TenantValue | null>(null);

const TENANT_ID = '00000000-0000-0000-0000-000000000001';

export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from('tenants')
      .select('id, name, slug, plan')
      .eq('id', TENANT_ID)
      .maybeSingle();

    if (queryError || !data) {
      setError(true);
      setLoading(false);
      return;
    }
    setTenant(data as Tenant);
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
    <TenantContext.Provider value={{ tenant, loading, error, refresh, setPlan }}>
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
