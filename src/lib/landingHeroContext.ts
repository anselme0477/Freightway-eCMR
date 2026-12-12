import { createContext, useContext } from 'react';

/** True on the marketing landing when trial / office sign-in / driver CTAs are shown. */
export const LandingHeroActionsContext = createContext(false);

export function useLandingHeroActions(): boolean {
  return useContext(LandingHeroActionsContext);
}