import { ShieldCheck } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';

export function LegalBadge() {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-ocean-100 px-2.5 py-1 text-xs font-semibold text-ocean-800 dark:bg-ocean-500/20 dark:text-ocean-300">
      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
      {t('sign.legal.badge')}
    </span>
  );
}
