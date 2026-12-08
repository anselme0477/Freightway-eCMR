import { type Plan, normalizePlan, planMeetsMinimum } from './planConfig';

export type FeatureKey =
  | 'module.driver'
  | 'module.esg'
  | 'module.whistleblower'
  | 'feature.damagePhotos'
  | 'feature.offlineSync'
  | 'feature.archiveStaging'
  | 'feature.webhookArchive'
  | 'feature.googleCalendar'
  | 'feature.ublExport'
  | 'feature.peppolSettings'
  | 'feature.pdfOrderImport'
  | 'feature.customPdfBranding';

const MIN_PLAN: Record<FeatureKey, Plan> = {
  'module.driver': 'plus',
  'module.esg': 'plus',
  'module.whistleblower': 'enterprise',
  'feature.damagePhotos': 'plus',
  'feature.offlineSync': 'plus',
  'feature.archiveStaging': 'pro',
  'feature.webhookArchive': 'pro',
  'feature.googleCalendar': 'pro',
  'feature.ublExport': 'pro',
  'feature.peppolSettings': 'enterprise',
  'feature.pdfOrderImport': 'enterprise',
  'feature.customPdfBranding': 'enterprise',
};

export function isFeatureAllowed(planInput: string | Plan, feature: FeatureKey): boolean {
  const plan = typeof planInput === 'string' ? normalizePlan(planInput) : planInput;
  if (plan === 'trial') {
    if (feature === 'module.whistleblower' || feature === 'feature.peppolSettings') return false;
    return true;
  }
  return planMeetsMinimum(plan, MIN_PLAN[feature]);
}

export function isModuleAllowed(
  module: 'trips' | 'driver' | 'dashboard' | 'esg' | 'whistleblower',
  planInput: string | Plan,
): boolean {
  const plan = typeof planInput === 'string' ? normalizePlan(planInput) : planInput;
  switch (module) {
    case 'trips':
    case 'dashboard':
      return true;
    case 'driver':
      return isFeatureAllowed(plan, 'module.driver') || plan === 'trial';
    case 'esg':
      return isFeatureAllowed(plan, 'module.esg') || plan === 'trial';
    case 'whistleblower':
      return isFeatureAllowed(plan, 'module.whistleblower');
  }
}

export function minimumPlanForFeature(feature: FeatureKey): Plan {
  return MIN_PLAN[feature];
}