export type VehicleType = 'rigid_diesel' | 'artic_diesel' | 'rigid_electric' | 'artic_hybrid';

export type TripEventType = 'arrived' | 'loading_started' | 'process_finished' | 'departed';

export type TripStatus = 'active' | 'completed';

export type TripEvent = {
  event_type: TripEventType;
  occurred_at: string;
  latitude: number | null;
  longitude: number | null;
};

export type Trip = {
  id: string;
  origin: string;
  destination: string;
  plate: string;
  adr_code: string;
  vehicle_type: VehicleType;
  distance_km: number;
  status: TripStatus;
  seal_numbers: string | null;
  pressure_bar: number | null;
  temperature_c: number | null;
  eftco_certificate_name: string | null;
  created_at: string;
  completed_at: string | null;
  trip_events: TripEvent[];
};

export const VEHICLE_TYPES: VehicleType[] = ['artic_diesel', 'rigid_diesel', 'artic_hybrid', 'rigid_electric'];

export const MILESTONE_ORDER: TripEventType[] = ['arrived', 'loading_started', 'process_finished', 'departed'];
