import { useI18n } from '../../i18n/I18nProvider';

type OfflineModeToggleProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
};

export function OfflineModeToggle({ checked, onChange }: OfflineModeToggleProps) {
  const { t } = useI18n();

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="min-w-0">
        <p className="font-semibold text-slate-900 dark:text-white">{t('driver.offline.toggle')}</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('driver.offline.hint')}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={t('driver.offline.toggle')}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-8 w-14 flex-shrink-0 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 ${
          checked ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'
        }`}
      >
        <span
          className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? 'translate-x-7' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

type OfflineBannerProps = {
  queuedCount: number;
};

export function OfflineBanner({ queuedCount }: OfflineBannerProps) {
  const { t } = useI18n();

  return (
    <div
      role="status"
      className="animate-fade-in flex items-start gap-3 rounded-xl border-2 border-amber-500 bg-amber-100 px-5 py-4 text-amber-700 shadow-sm dark:bg-amber-500/20 dark:text-amber-500"
    >
      <span className="mt-2 h-3 w-3 flex-shrink-0 animate-pulse rounded-full bg-amber-600" aria-hidden="true" />
      <div>
        <p className="text-lg font-bold">{t('driver.offline.banner')}</p>
        <p className="text-sm font-medium">{t('driver.offline.queued', { n: queuedCount })}</p>
      </div>
    </div>
  );
}
