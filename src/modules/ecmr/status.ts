import type { TranslationKey } from '../../i18n/I18nProvider';
import type { EcmrStatus } from './types';

export const STATUS_LABEL_KEY: Record<EcmrStatus, TranslationKey> = {
  Draft: 'ecmr.status.draft',
  Loading: 'ecmr.status.loading',
  'In Transit': 'ecmr.status.inTransit',
  Unloading: 'ecmr.status.unloading',
  Completed: 'ecmr.status.completed',
  Discrepancy: 'ecmr.status.discrepancy',
};

export const STATUS_TONE: Record<EcmrStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  Loading: 'bg-ocean-100 text-ocean-700 dark:bg-ocean-900/50 dark:text-ocean-400',
  'In Transit': 'bg-ocean-600 text-white dark:bg-ocean-700 dark:text-white',
  Unloading: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-500',
  Completed: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-500',
  Discrepancy: 'bg-danger-100 text-danger-700 dark:bg-danger-500/20 dark:text-danger-300',
};
