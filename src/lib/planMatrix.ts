import { PLANS, type Plan, PLAN_LIMITS } from './planConfig';
import { type FeatureKey, isFeatureAllowed, isModuleAllowed } from './planFeatures';

export const MATRIX_PLANS = PLANS;

export const MATRIX_MODULES = ['trips', 'dashboard', 'driver', 'esg', 'whistleblower'] as const;
export type MatrixModule = (typeof MATRIX_MODULES)[number];

export const MATRIX_FEATURES: FeatureKey[] = [
  'feature.damagePhotos',
  'feature.offlineSync',
  'feature.archiveStaging',
  'feature.webhookArchive',
  'feature.googleCalendar',
  'feature.ublExport',
  'feature.peppolSettings',
  'feature.pdfOrderImport',
  'feature.customPdfBranding',
];

export function matrixModuleAllowed(plan: Plan, module: MatrixModule): boolean {
  return isModuleAllowed(module, plan);
}

export function matrixFeatureAllowed(plan: Plan, feature: FeatureKey): boolean {
  return isFeatureAllowed(plan, feature);
}

export function formatMatrixLimit(value: number | null): 'unlimited' | number {
  if (value === null) return 'unlimited';
  return value;
}

export function matrixLimits(plan: Plan) {
  const limits = PLAN_LIMITS[plan];
  return {
    tractors: limits.tractors,
    cmr: limits.cmrPerYear ?? limits.cmrTrialTotal,
    cmrIsTrialTotal: limits.cmrPerYear === null && limits.cmrTrialTotal !== null,
  };
}