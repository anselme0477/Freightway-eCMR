import type { TranslationKey } from '../../i18n/I18nProvider';
import type { EcmrStatus } from './types';

export const STATUS_LABEL_KEY: Record<EcmrStatus, TranslationKey> = {
  Draft: 'ecmr.status.draft',
  Planned: 'ecmr.status.planned',
  Loading: 'ecmr.status.loading',
  'In Transit': 'ecmr.status.inTransit',
  Loaded: 'ecmr.status.loaded',
  Unloading: 'ecmr.status.unloading',
  Unloaded: 'ecmr.status.unloaded',
  Completed: 'ecmr.status.completed',
  Signed: 'ecmr.status.signed',
  Discrepancy: 'ecmr.status.discrepancy',
};

export const STATUS_TONE: Record<EcmrStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  Planned: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300',
  Loading: 'bg-ocean-100 text-ocean-700 dark:bg-ocean-900/50 dark:text-ocean-400',
  'In Transit': 'bg-ocean-600 text-white dark:bg-ocean-700 dark:text-white',
  Loaded: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  Unloading: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-500',
  Unloaded: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-400',
  Completed: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-500',
  Signed: 'bg-success-200 text-success-800 dark:bg-success-500/30 dark:text-success-400',
  Discrepancy: 'bg-danger-100 text-danger-700 dark:bg-danger-500/20 dark:text-danger-300',
};
