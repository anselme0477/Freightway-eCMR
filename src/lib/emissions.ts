import type { VehicleType } from '../modules/trips/types';

export const EMISSION_FACTORS_KG_PER_KM: Record<VehicleType, number> = {
  rigid_diesel: 0.72,
  artic_diesel: 1.05,
  rigid_electric: 0.08,
  artic_hybrid: 0.58,
};

export function calculateEmissionsKg(vehicleType: VehicleType, distanceKm: number): number {
  return Math.round(EMISSION_FACTORS_KG_PER_KM[vehicleType] * distanceKm);
}

export function formatTonnes(kg: number): string {
  return (kg / 1000).toFixed(2);
}
