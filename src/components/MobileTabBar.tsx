import { useMemo, useState } from 'react';
import { LayoutDashboard, Lock, LogOut, Moon, MoreHorizontal, Smartphone, Sun, Truck } from 'lucide-react';
import { useAuth } from '../lib/AuthProvider';
import { useI18n, LANGUAGE_OPTIONS, type LangCode, type TranslationKey } from '../i18n/I18nProvider';
import { useRouter, type Route } from '../lib/router';
import { useTheme } from '../lib/theme';
import { canManageDriverRoster } from '../lib/appRoles';
import { isModuleAllowed, useTenant } from '../lib/useTenant';
import { useSuperAdmin } from '../lib/useSuperAdmin';

type ModuleId = 'trips' | 'driver' | 'dashboard' | 'esg' | 'whistleblower';

const DISPATCH_TABS: { id: ModuleId | 'more'; labelKey: TranslationKey; icon: typeof Truck; route?: Route }[] = [
  { id: 'dashboard', labelKey: 'nav.dashboardShort', icon: LayoutDashboard, route: 'dashboard' },
  { id: 'trips', labelKey: 'nav.tripsShort', icon: Truck, route: 'trips' },
  { id: 'driver', labelKey: 'driver.titleShort', icon: Smartphone, route: 'driver' },
  { id: 'more', labelKey: 'nav.more', icon: MoreHorizontal },
];

const DRIVER_TABS: { id: 'driver' | 'more'; labelKey: TranslationKey; icon: typeof Smartphone; route?: Route }[] = [
  { id: 'driver', labelKey: 'driver.titleShort', icon: Smartphone, route: 'driver' },
  { id: 'more', labelKey: 'nav.more', icon: MoreHorizontal },
];

const MORE_ROUTES: Route[] = ['esg', 'whistleblower', 'settings', 'super-admin'];

export function MobileTabBar() {
  const { t, lang, setLang } = useI18n();
  const { theme, toggle } = useTheme();
  const { route, navigate } = useRouter();
  const { signOut } = useAuth();
  const { tenant, role } = useTenant();
  const { isSuperAdmin } = useSuperAdmin();
  const [moreOpen, setMoreOpen] = useState(false);

  const plan = tenant?.plan ?? 'plus';
  const isDriver = role === 'driver';

  const tabs = isDriver ? DRIVER_TABS : DISPATCH_TABS;

  const moreActive = useMemo(() => MORE_ROUTES.includes(route), [route]);

  const go = (to: Route) => {
    setMoreOpen(false);
    navigate(to);
  };

  return (
    <>
      <nav
        aria-label={t('nav.modules')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        <ul className={`mx-auto grid max-w-lg ${isDriver ? 'grid-cols-2' : 'grid-cols-4'} gap-0 px-1 pt-1`}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isMore = tab.id === 'more';
            const allowed =
              isMore ||
              tab.id === 'dashboard' ||
              tab.id === 'trips' ||
              (tab.id !== 'more' && isModuleAllowed(tab.id, plan));
            const active = isMore
              ? moreActive || moreOpen
              : tab.id === 'driver'
                ? route === 'driver' || route === 'driver/sign'
                : route === tab.id;

            return (
              <li key={tab.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (isMore) {
                      setMoreOpen(true);
                      return;
                    }
                    if (tab.route) go(tab.route);
                  }}
                  className={`flex w-full flex-col items-center gap-0.5 rounded-lg px-1 py-2 text-[10px] font-semibold leading-tight transition-colors ${
                    active
                      ? 'text-ocean-700 dark:text-ocean-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                      active ? 'bg-ocean-100 text-ocean-700 dark:bg-ocean-900/50 dark:text-ocean-200' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="max-w-full truncate px-0.5">
                    {t(tab.labelKey)}
                    {!isMore && !allowed && <Lock className="ml-0.5 inline h-2.5 w-2.5" aria-hidden="true" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label={t('common.close')}
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMoreOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.more')}
            className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
          >
            <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">{t('nav.moreMenu')}</h2>
            <ul className="space-y-1">
              {!isDriver && (
                <>
                  <MoreRow
                    label={t('nav.esg')}
                    locked={!isModuleAllowed('esg', plan)}
                    onClick={() => go('esg')}
                  />
                  <MoreRow
                    label={t('nav.whistleblower')}
                    locked={!isModuleAllowed('whistleblower', plan)}
                    onClick={() => go('whistleblower')}
                  />
                </>
              )}
              {canManageDriverRoster(role) && (
                <MoreRow label={t('settings.nav')} onClick={() => go('settings')} />
              )}
              {isSuperAdmin && <MoreRow label={t('superadmin.nav')} onClick={() => go('super-admin')} />}
            </ul>

            <div className="my-3 border-t border-slate-200 dark:border-slate-700" />

            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="mobile-lang">
              {t('lang.label')}
            </label>
            <select
              id="mobile-lang"
              value={lang}
              onChange={(event) => setLang(event.target.value as LangCode)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800"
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
              className="mt-3 flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium dark:border-slate-700"
            >
              <span>{theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}</span>
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => void signOut()}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 py-2.5 text-sm font-semibold text-slate-800 dark:border-slate-600 dark:text-slate-100"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t('auth.signOut')}
            </button>

            <button type="button" className="mt-3 w-full py-2 text-sm font-medium text-ocean-700 dark:text-ocean-300" onClick={() => setMoreOpen(false)}>
              {t('common.close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function MoreRow({ label, onClick, locked = false }: { label: string; onClick: () => void; locked?: boolean }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <span className="flex items-center gap-2">
          {label}
          {locked && <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />}
        </span>
      </button>
    </li>
  );
}