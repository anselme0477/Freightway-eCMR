import { Check } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import type { EcmrOrder } from '../ecmr/types';
import { GeoIndicator } from './GeoIndicator';

type SubmissionSuccessProps = {
  order: EcmrOrder;
  offline: boolean;
  onNew: () => void;
};

export function SubmissionSuccess({ order, offline, onNew }: SubmissionSuccessProps) {
  const { t } = useI18n();

  return (
    <section className="animate-fade-in flex flex-col items-center gap-6 rounded-2xl border-2 border-success-600 bg-white p-8 text-center shadow-sm dark:bg-slate-900 sm:p-12">
      <span className="flex h-24 w-24 items-center justify-center rounded-full bg-success-600 text-white shadow-lg">
        <Check className="h-12 w-12" strokeWidth={3} aria-hidden="true" />
      </span>
      <div className="space-y-3">
        <h2 className="text-3xl font-bold leading-tight text-slate-900 dark:text-white">
          {offline ? t('driver.success.offlineTitle') : t('driver.success.title')}
        </h2>
        <p className="text-lg text-slate-700 dark:text-slate-300">
          {offline ? t('driver.success.offlineBody') : t('driver.success.body')}
        </p>
      </div>
      <p className="rounded-lg bg-slate-100 px-6 py-3 font-mono text-xl font-semibold text-slate-900 dark:bg-slate-800 dark:text-white">
        {order.referenceNumber}
      </p>
      <GeoIndicator location={order.locationStamp} pending={false} />
      <button
        type="button"
        onClick={onNew}
        className="w-full rounded-lg bg-ocean-600 px-6 py-4 text-lg font-semibold text-white transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 sm:w-auto"
      >
        {t('driver.success.newButton')}
      </button>
    </section>
  );
}
