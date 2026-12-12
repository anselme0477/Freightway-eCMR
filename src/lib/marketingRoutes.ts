import type { Route } from './router';

export const MARKETING_ROUTES: readonly Route[] = ['home', 'faq', 'privacy', 'terms'];

export function isMarketingRoute(route: Route): boolean {
  return (MARKETING_ROUTES as readonly string[]).includes(route);
}