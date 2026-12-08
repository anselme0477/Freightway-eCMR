import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useAuth } from './AuthProvider';

export function useSuperAdmin() {
  const { session } = useAuth();
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!session) {
      setIsSuperAdmin(false);
      setLoading(false);
      return;
    }
    await supabase.rpc('ensure_profile');
    const { data, error } = await supabase.rpc('auth_is_super_admin');
    setIsSuperAdmin(!error && data === true);
    setLoading(false);
  }, [session]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { isSuperAdmin, loading, refresh };
}