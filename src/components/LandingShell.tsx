import { type ReactNode, useState } from 'react';
import { LandingHeroActionsContext } from '../lib/landingHeroContext';
import { Check, Truck } from 'lucide-react';
import { Moon, Sun } from 'lucide-react';
import { useI18n } from '../i18n/I18nProvider';
import { useTheme } from '../lib/theme';
import { useRouter } from '../lib/router';
import { LanguagePicker } from './LanguagePicker';
import { ContactUsModal } from './ContactUsModal';
import { SiteFooter } from './SiteFooter';

type LandingShellProps = {
  children: ReactNode;
  onStartTrial: () => void;
  onSignIn: () => void;
  onDriver: () => void;
  showHeroActions?: boolean;
};

export function LandingShell({
  children,
  onStartTrial,
  onSignIn,
  onDriver,
  showHeroActions = true,
}: LandingShellProps) {
  const { t } = useI18n();
  const { theme, toggle } = useTheme();
  const { navigate } = useRouter();
  const [contactOpen, setContactOpen] = useState(false);

  return (
    <LandingHeroActionsContext.Provider value={showHeroActions}>
    <div className="min-h-screen bg-[#f4f8fb] dark:bg-slate-950">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-ocean-100/80 to-transparent dark:from-ocean-950/40"
        aria-hidden="true"
      />

      <header className="relative z-20 mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-4 sm:px-6">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-white/60 dark:hover:bg-slate-800/60"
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
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            {t('nav.contact')}
          </button>
          <LanguagePicker />
        <button
          type="button"
          onClick={toggle}
          aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
          className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        </div>
      </header>

      <div className="relative z-10 mx-auto grid max-w-6xl gap-10 px-4 pb-12 pt-2 sm:px-6 lg:grid-cols-2 lg:items-start lg:gap-12 lg:pb-16">
        <section className="space-y-6 lg:pt-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-ocean-600 to-brand-600 text-white shadow-md">
              <Truck className="h-7 w-7" aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold text-slate-900 dark:text-white">{t('app.name')}</span>
          </div>

          <div className="space-y-4">
            <h1 className="text-2xl font-semibold leading-tight text-slate-900 dark:text-white sm:text-3xl">
              {t('landing.headline')}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">{t('landing.subhead')}</p>
          </div>

          <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            {(['landing.bullet1', 'landing.bullet2', 'landing.bullet3'] as const).map((key) => (
              <li key={key} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-600 dark:text-brand-500" aria-hidden="true" />
                <span>{t(key)}</span>
              </li>
            ))}
          </ul>

          <div className={`flex flex-wrap gap-3 lg:hidden ${showHeroActions ? '' : 'hidden'}`}>
            <button
              type="button"
              onClick={onStartTrial}
              className="rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-ocean-700"
            >
              {t('landing.ctaTrial')}
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            >
              {t('landing.ctaSignIn')}
            </button>
            <button type="button" onClick={onDriver} className="text-sm font-semibold text-ocean-700 underline-offset-2 hover:underline dark:text-ocean-300">
              {t('landing.ctaDriver')}
            </button>
          </div>

          {showHeroActions && (
            <p className="text-xs text-slate-500 dark:text-slate-400 lg:hidden">{t('landing.driverHint')}</p>
          )}
        </section>

        <section className="w-full lg:sticky lg:top-8">
          <div className={`hidden flex-wrap gap-3 pb-4 lg:flex ${showHeroActions ? '' : '!hidden'}`}>
            <button
              type="button"
              onClick={onStartTrial}
              className="rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-ocean-700"
            >
              {t('landing.ctaTrial')}
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            >
              {t('landing.ctaSignIn')}
            </button>
            <button type="button" onClick={onDriver} className="text-sm font-semibold text-ocean-700 hover:underline dark:text-ocean-300">
              {t('landing.ctaDriver')}
            </button>
          </div>
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            {children}
          </div>
          {showHeroActions && (
            <p className="mt-3 hidden text-xs text-slate-500 dark:text-slate-400 lg:block">{t('landing.driverHint')}</p>
          )}
        </section>
      </div>

      <SiteFooter className="relative z-10" onContactClick={() => setContactOpen(true)} />
      <ContactUsModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
    </LandingHeroActionsContext.Provider>
  );
}