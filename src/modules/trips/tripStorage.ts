import { SEED_TRIPS } from './seed';
import type { Trip } from './types';

const TRIPS_KEY = 'elh-trips';

function isTrip(value: unknown): value is Trip {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<Trip>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.origin === 'string' &&
    typeof candidate.destination === 'string' &&
    typeof candidate.plate === 'string' &&
    typeof candidate.adr_code === 'string' &&
    typeof candidate.status === 'string' &&
    typeof candidate.created_at === 'string' &&
    Array.isArray(candidate.trip_events)
  );
}

export function loadTrips(): Trip[] {
  try {
    const raw = window.localStorage.getItem(TRIPS_KEY);
    if (raw === null) {
      saveTrips(SEED_TRIPS);
      return SEED_TRIPS;
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isTrip) : SEED_TRIPS;
  } catch {
    return SEED_TRIPS;
  }
}

export function saveTrips(trips: Trip[]): void {
  window.localStorage.setItem(TRIPS_KEY, JSON.stringify(trips));
}
