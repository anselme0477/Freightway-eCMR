import { useCallback, useEffect, useState } from 'react';

export type Route = 'trips' | 'driver' | 'driver/sign' | 'dashboard' | 'esg' | 'whistleblower' | 'settings' | 'super-admin' | 'report';

function parseHash(): Route {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'driver') return 'driver';
  if (hash === 'driver/sign') return 'driver/sign';
  if (hash === 'dashboard') return 'dashboard';
  if (hash === 'esg') return 'esg';
  if (hash === 'whistleblower') return 'whistleblower';
  if (hash === 'settings') return 'settings';
  if (hash === 'super-admin') return 'super-admin';
  if (hash === 'trips') return 'trips';
  if (hash === 'report') return 'report';
  return 'dashboard';
}

export function useRouter() {
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const handler = () => setRoute(parseHash());
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);

  const navigate = useCallback((to: Route) => {
    window.location.hash = to;
  }, []);

  return { route, navigate };
}
