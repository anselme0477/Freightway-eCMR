import { useState, type ReactNode } from 'react';
import { Truck } from 'lucide-react';
import { Moon, Sun } from 'lucide-react';
import { useI18n } from '../i18n/I18nProvider';
import { useRouter } from '../lib/router';
import { useTheme } from '../lib/theme';
import { LanguagePicker } from './LanguagePicker';
import { ContactUsModal } from './ContactUsModal';
import { SiteFooter } from './SiteFooter';

type PublicMarketingLayoutProps = {
  children: ReactNode;
};

export function PublicMarketingLayout({ children }: PublicMarketingLayoutProps) {
  const { t } = useI18n();
  const { theme, toggle } = useTheme();
  const { navigate } = useRouter();
  const [contactOpen, setContactOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#f4f8fb] dark:bg-slate-950">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
            title={t('nav.home')}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-ocean-600 to-brand-600 text-white shadow-sm">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-slate-900 dark:text-white">{t('app.name')}</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="hidden rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex"
            >
              {t('nav.contact')}
            </button>
            <LanguagePicker />
            <button
              type="button"
              onClick={toggle}
              aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      <SiteFooter onContactClick={() => setContactOpen(true)} />
      <ContactUsModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  );
}