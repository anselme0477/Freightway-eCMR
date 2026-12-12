import { useEffect } from 'react';
import type { AppRole } from '../lib/useTenant';
import { useRouter } from '../lib/router';
import { isMarketingRoute } from '../lib/marketingRoutes';

const DRIVER_ROUTES = new Set(['driver', 'driver/sign']);

type Props = {
  role: AppRole | null;
  loading: boolean;
};

export function RoleDefaultRoute({ role, loading }: Props) {
  const { route, navigate } = useRouter();

  useEffect(() => {
    if (loading || !role) return;

    if (isMarketingRoute(route)) return;

    if (role === 'driver') {
      if (!DRIVER_ROUTES.has(route)) {
        navigate('driver');
      }
      return;
    }

    const hash = window.location.hash.replace(/^#/, '');
    const pathOnly = hash.split('?')[0] ?? '';
    if (!pathOnly) {
      navigate('dashboard');
    }
  }, [role, loading, navigate, route]);

  return null;
}