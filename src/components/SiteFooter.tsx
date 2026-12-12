import { useI18n } from '../i18n/I18nProvider';
import { useRouter } from '../lib/router';

type SiteFooterProps = {
  onContactClick?: () => void;
  className?: string;
};

export function SiteFooter({ onContactClick, className = '' }: SiteFooterProps) {
  const { t } = useI18n();
  const { navigate } = useRouter();

  const linkClass =
    'font-medium text-ocean-700 underline-offset-2 hover:underline dark:text-ocean-300';

  return (
    <footer
      className={`border-t border-slate-200/80 py-6 text-center text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4">
        <button type="button" onClick={() => navigate('faq')} className={linkClass}>
          {t('nav.faq')}
        </button>
        <button type="button" onClick={() => navigate('privacy')} className={linkClass}>
          {t('nav.privacy')}
        </button>
        <button type="button" onClick={() => navigate('terms')} className={linkClass}>
          {t('nav.terms')}
        </button>
        <a href="#track" className={linkClass}>
          {t('landing.footerTrack')}
        </a>
        <a href="#verify" className={linkClass}>
          {t('landing.footerVerify')}
        </a>
        {onContactClick ? (
          <button type="button" onClick={onContactClick} className={linkClass}>
            {t('nav.contact')}
          </button>
        ) : null}
      </div>
    </footer>
  );
}