import { MILESTONE_ORDER, type Trip, TripEvent, TripEventType } from './types';

export const WAIT_ALERT_MINUTES = 120;

function findEvent(trip: Trip, type: TripEventType): TripEvent | undefined {
  return trip.trip_events.find((event) => event.event_type === type);
}

export function getWaitingMinutes(trip: Trip, now: number): number | null {
  const arrived = findEvent(trip, 'arrived');
  if (!arrived) return null;
  const loadingStarted = findEvent(trip, 'loading_started');
  const end = loadingStarted ? Date.parse(loadingStarted.occurred_at) : now;
  return Math.max(0, Math.round((end - Date.parse(arrived.occurred_at)) / 60000));
}

export function getLastMilestone(trip: Trip): TripEventType | null {
  let last: TripEventType | null = null;
  for (const type of MILESTONE_ORDER) {
    if (findEvent(trip, type)) last = type;
  }
  return last;
}
