import { useCallback, useEffect, useState } from 'react';

export type Route =
  | 'trips'
  | 'driver'
  | 'driver/sign'
  | 'dashboard'
  | 'esg'
  | 'whistleblower'
  | 'settings'
  | 'super-admin'
  | 'report'
  | 'home'
  | 'faq'
  | 'privacy'
  | 'terms';

function parseHash(): Route {
  const hash = window.location.hash.replace(/^#/, '');
  const pathOnly = hash.split('?')[0] ?? '';
  if (pathOnly === 'home') return 'home';
  if (pathOnly === 'faq') return 'faq';
  if (pathOnly === 'privacy') return 'privacy';
  if (pathOnly === 'terms') return 'terms';
  if (pathOnly === 'driver') return 'driver';
  if (pathOnly === 'driver/sign') return 'driver/sign';
  if (pathOnly === 'dashboard') return 'dashboard';
  if (pathOnly === 'esg') return 'esg';
  if (pathOnly === 'whistleblower') return 'whistleblower';
  if (pathOnly === 'settings') return 'settings';
  if (pathOnly === 'super-admin') return 'super-admin';
  if (pathOnly === 'trips') return 'trips';
  if (pathOnly === 'report') return 'report';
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
