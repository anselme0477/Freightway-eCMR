import { useEffect } from 'react';
import type { AppRole } from '../lib/useTenant';
import { useRouter } from '../lib/router';

type Props = {
  role: AppRole | null;
  loading: boolean;
};

export function RoleDefaultRoute({ role, loading }: Props) {
  const { route, navigate } = useRouter();

  useEffect(() => {
    if (loading || !role) return;
    const hash = window.location.hash.replace(/^#/, '');
    const pathOnly = hash.split('?')[0] ?? '';
    if (pathOnly && pathOnly !== 'dashboard') return;

    if (role === 'driver') {
      navigate('driver');
      return;
    }
    if (!pathOnly) {
      navigate('dashboard');
    }
  }, [role, loading, navigate, route]);

  return null;
}