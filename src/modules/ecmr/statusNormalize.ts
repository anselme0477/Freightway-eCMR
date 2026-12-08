import { ECMR_STATUSES, type EcmrStatus } from './types';

const STATUS_ALIASES: Record<string, EcmrStatus> = {
  draft: 'Draft',
  planned: 'Planned',
  loading: 'Loading',
  in_transit: 'In Transit',
  'in transit': 'In Transit',
  loaded: 'Loaded',
  unloading: 'Unloading',
  unloaded: 'Unloaded',
  completed: 'Completed',
  signed: 'Signed',
  discrepancy: 'Discrepancy',
};

export function normalizeEcmrStatus(value: unknown): EcmrStatus | null {
  if (typeof value !== 'string') return null;
  if ((ECMR_STATUSES as readonly string[]).includes(value)) return value as EcmrStatus;
  const direct = STATUS_ALIASES[value];
  if (direct) return direct;
  const lower = STATUS_ALIASES[value.toLowerCase()];
  return lower ?? null;
}