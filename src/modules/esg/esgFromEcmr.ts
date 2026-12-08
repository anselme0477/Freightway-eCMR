import { calculateEmissionsKg } from '../../lib/emissions';
import { parseLegalData } from '../ecmr/cmrLegal';
import type { EcmrRow } from '../ecmr/ecmrRemote';
import type { VehicleType } from '../trips/types';

export const ESG_COMPLETED_STATUSES = new Set(['Completed', 'Signed', 'Unloaded']);

export const DEFAULT_ROUTE_KM_WHEN_MISSING = 100;

export type EsgEcmrRow = {
  id: string;
  reference: string;
  route: string;
  plate: string;
  vehicleType: VehicleType;
  distanceKm: number;
  distanceEstimated: boolean;
  co2kg: number;
  grossWeightKg: number | null;
  completedAt: string;
  month: string;
};

export function inferVehicleType(_truckPlate: string, trailerPlate: string): VehicleType {
  if (trailerPlate.trim().length > 0) return 'artic_diesel';
  return 'rigid_diesel';
}

export function distanceKmFromLegal(raw: unknown): { km: number; estimated: boolean } {
  const legal = parseLegalData(raw);
  const parsed = Number.parseFloat(legal.routeDistanceKm.replace(',', '.'));
  if (Number.isFinite(parsed) && parsed > 0) {
    return { km: parsed, estimated: false };
  }
  return { km: DEFAULT_ROUTE_KM_WHEN_MISSING, estimated: true };
}

export function ecmrRowToEsg(row: EcmrRow): EsgEcmrRow | null {
  if (!ESG_COMPLETED_STATUSES.has(row.status)) return null;

  const legal = parseLegalData(row.legal_data);
  const { km, estimated } = distanceKmFromLegal(row.legal_data);
  const vehicleType = inferVehicleType(row.truck_license_plate, row.trailer_license_plate);
  const weight = Number.parseFloat(legal.box11GrossWeightKg.replace(',', '.'));
  const origin = legal.box4PlaceAndDateTakingOver.trim() || '—';
  const dest = legal.box3PlaceOfDelivery.trim() || '—';
  const completedAt = row.immutable_at ?? row.updated_at ?? row.created_at;

  return {
    id: row.id,
    reference: row.reference_number,
    route: `${origin} → ${dest}`,
    plate: row.truck_license_plate,
    vehicleType,
    distanceKm: km,
    distanceEstimated: estimated,
    co2kg: calculateEmissionsKg(vehicleType, km),
    grossWeightKg: Number.isFinite(weight) && weight > 0 ? weight : null,
    completedAt,
    month: completedAt.slice(0, 7),
  };
}

export function filterEsgByYear(rows: EsgEcmrRow[], year: number): EsgEcmrRow[] {
  const prefix = `${year}-`;
  return rows.filter((r) => r.completedAt.startsWith(prefix));
}