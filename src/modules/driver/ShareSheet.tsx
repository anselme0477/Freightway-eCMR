import { Mail, MessageCircle } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';

export type ShareChannel = 'whatsapp' | 'email';

type ShareSheetProps = {
  onShare: (channel: ShareChannel) => void;
  onCancel: () => void;
};

const optionClass =
  'flex flex-col items-center gap-2 rounded-xl border border-slate-300 bg-white p-4 text-sm font-semibold text-slate-900 transition-colors hover:border-ocean-500 hover:bg-ocean-50 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700';

export function ShareSheet({ onShare, onCancel }: ShareSheetProps) {
  const { t } = useI18n();

  return (
    <div className="animate-fade-in space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
      <p className="text-sm font-semibold text-slate-900 dark:text-white">{t('sign.share.title')}</p>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => onShare('whatsapp')} className={optionClass}>
          <MessageCircle className="h-6 w-6 text-success-700 dark:text-success-500" aria-hidden="true" />
          {t('sign.share.whatsapp')}
        </button>
        <button type="button" onClick={() => onShare('email')} className={optionClass}>
          <Mail className="h-6 w-6 text-ocean-700 dark:text-ocean-300" aria-hidden="true" />
          {t('sign.share.email')}
        </button>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="w-full rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        {t('common.cancel')}
      </button>
    </div>
  );
}
