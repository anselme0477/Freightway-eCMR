import { useMemo, useState } from 'react';
import { ContactUsModal } from './ContactUsModal';
import { LogOut } from 'lucide-react';
import { useAuth } from '../lib/AuthProvider';
import { useI18n, type TranslationKey } from '../i18n/I18nProvider';
import { useTenant, isModuleAllowed } from '../lib/useTenant';
import { useSuperAdmin } from '../lib/useSuperAdmin';
import { useRouter } from '../lib/router';
import { BarChart3, LayoutDashboard, Lock, Settings, Shield, Smartphone, Truck } from 'lucide-react';
import { useTheme } from '../lib/theme';
import { LANGUAGE_OPTIONS, type LangCode } from '../i18n/I18nProvider';
import { Moon, Sun } from 'lucide-react';

type ModuleId = 'trips' | 'driver' | 'dashboard' | 'esg' | 'whistleblower';

const MODULE_NAV: { id: ModuleId; labelKey: TranslationKey; icon: typeof Truck }[] = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { id: 'driver', labelKey: 'driver.title', icon: Smartphone },
  { id: 'trips', labelKey: 'nav.trips', icon: Truck },
  { id: 'esg', labelKey: 'nav.esg', icon: BarChart3 },
  { id: 'whistleblower', labelKey: 'nav.whistleblower', icon: Shield },
];

export function AppHeader() {
  const { t, lang, setLang } = useI18n();
  const { theme, toggle } = useTheme();
  const { route, navigate } = useRouter();
  const { user, signOut } = useAuth();
  const { tenant, role } = useTenant();

  const roleLabelKey: TranslationKey | null =
    role === 'owner' ? 'auth.role.owner' : role === 'dispatcher' ? 'auth.role.dispatcher' : role === 'driver' ? 'auth.role.driver' : null;
  const { isSuperAdmin } = useSuperAdmin();
  const [contactOpen, setContactOpen] = useState(false);

  const plan = tenant?.plan ?? 'plus';

  const navItems = useMemo(() => {
    const visible =
      role === 'driver'
        ? MODULE_NAV.filter((item) => item.id === 'driver')
        : MODULE_NAV.filter((item) => item.id !== 'driver');
    return visible.map((item) => ({
      ...item,
      allowed: isModuleAllowed(item.id, plan),
      active:
        item.id === 'driver' ? route === 'driver' || route === 'driver/sign' : route === item.id,
    }));
  }, [route, plan, role]);

  const handleNavClick = (id: ModuleId, allowed: boolean) => {
    if (!allowed) return;
    navigate(id);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('home')}
            title={t('nav.home')}
            className="flex items-center gap-2 rounded-lg px-1 py-1 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-ocean-600 to-brand-600 text-white shadow-sm">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="hidden truncate text-sm font-semibold text-slate-900 dark:text-white sm:inline sm:text-base">{t('app.name')}</span>
          </button>

          <nav aria-label={t('nav.modules')} className="hidden md:block">
            <ul className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id, item.allowed)}
                      disabled={!item.allowed}
                      title={item.allowed ? undefined : t('nav.locked')}
                      className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                        item.active
                          ? 'bg-ocean-50 text-ocean-700 dark:bg-ocean-900/30 dark:text-ocean-300'
                          : item.allowed
                            ? 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                            : 'cursor-not-allowed text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {t(item.labelKey)}
                      {!item.allowed && <Lock className="h-3 w-3" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="hidden rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800 lg:inline-flex"
          >
            {t('nav.contact')}
          </button>
          {roleLabelKey && (
            <span
              className="hidden max-w-[10rem] truncate rounded-full border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300 lg:inline"
              title={user?.email ?? undefined}
            >
              {t(roleLabelKey)}
              {user?.email ? ` · ${user.email.split('@')[0]}` : ''}
            </span>
          )}
          {tenant && role !== 'driver' && (
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="rounded-full border border-ocean-200 bg-ocean-50/80 px-2.5 py-1 text-xs font-semibold uppercase text-ocean-800 hover:bg-ocean-100 dark:border-ocean-800 dark:bg-ocean-950/50 dark:text-ocean-200 md:inline-flex"
            >
              {t(`plan.${plan}` as TranslationKey)}
            </button>
          )}
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => navigate('super-admin')}
              className={`hidden rounded-md border px-2 py-1.5 text-xs font-semibold sm:inline-flex ${
                route === 'super-admin'
                  ? 'border-ocean-500 text-ocean-700 dark:border-ocean-400 dark:text-ocean-300'
                  : 'border-slate-300 text-slate-700 dark:border-slate-600 dark:text-slate-200'
              }`}
            >
              {t('superadmin.nav')}
            </button>
          )}
          {(role === 'owner' || role === 'dispatcher') && (
          <button
            type="button"
            onClick={() => navigate('settings')}
            title={t('settings.nav')}
            className={`hidden h-9 w-9 items-center justify-center rounded-md border border-slate-300 sm:flex ${
              route === 'settings'
                ? 'bg-ocean-50 text-ocean-700 dark:bg-ocean-900/30 dark:text-ocean-300'
                : 'text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">{t('settings.nav')}</span>
          </button>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="hidden h-9 items-center gap-1 rounded-md border border-slate-300 px-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {t('auth.signOut')}
          </button>

          <label className="sr-only" htmlFor="language-select">
            {t('lang.label')}
          </label>
          <select
            id="language-select"
            value={lang}
            onChange={(event) => setLang(event.target.value as LangCode)}
            className="hidden h-9 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 md:block"
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={toggle}
            aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
            title={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
            className="hidden h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 md:flex"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
      <ContactUsModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </header>
  );
}
