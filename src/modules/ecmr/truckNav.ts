import type { LocationStamp } from './types';

export type TruckNavApp = 'sygic' | 'geo' | 'google' | 'waze';

export type TruckNavOption = {
  app: TruckNavApp;
  href: string;
};

function coordinateQuery(stamp: LocationStamp): string {
  return `${stamp.lat},${stamp.lng}`;
}

export function buildTruckNavOptions(stamp: LocationStamp, label: string): TruckNavOption[] {
  const coords = coordinateQuery(stamp);
  return [
    {
      app: 'sygic',
      href: `com.sygic.aura://coordinate|${stamp.lng}|${stamp.lat}|drive`,
    },
    {
      app: 'geo',
      href: `geo:${coords}${label ? `?q=${encodeURIComponent(label)}` : ''}`,
    },
    {
      app: 'google',
      href: `https://www.google.com/maps/dir/?api=1&destination=${coords}&travelmode=driving&dir_action=navigate`,
    },
    {
      app: 'waze',
      href: `https://waze.com/ul?ll=${coords}&navigate=yes`,
    },
  ];
}

export function openTruckNav(option: TruckNavOption): void {
  window.location.href = option.href;
}
