import { useI18n } from '../../i18n/I18nProvider';
import { pendingOutboxCounts } from '../ecmr/driverSync';

type DriverOutboxPanelProps = {
  onSync: () => void;
  syncing: boolean;
  browserOnline: boolean;
};

export function DriverOutboxPanel({ onSync, syncing, browserOnline }: DriverOutboxPanelProps) {
  const { t } = useI18n();
  const counts = pendingOutboxCounts();
  const total = counts.submissions + counts.signatures;
  if (total === 0 && browserOnline) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <p className="font-semibold text-slate-900 dark:text-white">{t('driver.sync.title')}</p>
      {!browserOnline && <p className="mt-1 text-sm text-amber-700 dark:text-amber-400">{t('driver.offline.networkOffline')}</p>}
      {total > 0 && (
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t('driver.sync.pending', { submissions: counts.submissions, signatures: counts.signatures })}
        </p>
      )}
      <button
        type="button"
        disabled={syncing || !browserOnline || total === 0}
        onClick={onSync}
        className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-ocean-600 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-700 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
      >
        {syncing ? t('common.loading') : t('driver.sync.now')}
      </button>
    </div>
  );
}