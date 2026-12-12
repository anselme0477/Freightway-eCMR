import { AppHeader } from './components/AppHeader';
import { MobileTabBar } from './components/MobileTabBar';
import { InviteLinkWrongAccountBanner } from './components/InviteLinkWrongAccountBanner';
import { TrialWorkspaceBanner } from './components/TrialWorkspaceBanner';
import { WorkspaceExpiredGate } from './components/WorkspaceExpiredGate';
import { RoleDefaultRoute } from './components/RoleDefaultRoute';
import { useI18n } from './i18n/I18nProvider';
import { isModuleAllowed, useTenant } from './lib/useTenant';
import { useRouter } from './lib/router';
import { TripsPage } from './modules/trips/TripsPage';
import { DriverPage } from './modules/driver/DriverPage';
import { SignPage } from './modules/driver/SignPage';
import { DispatcherDashboardPage } from './modules/dashboard/DispatcherDashboardPage';
import { EsgPage } from './modules/esg/EsgPage';
import { WbPage } from './modules/whistleblower/WbPage';
import { WbReportPage } from './modules/whistleblower/WbReportPage';
import { parseReportHash } from './modules/whistleblower/types';
import { PublicShell } from './modules/public/PublicShell';
import { TrackPage } from './modules/public/TrackPage';
import { VerifyPage } from './modules/public/VerifyPage';
import {
  parsePublicCodeHash,
  parsePublicTrackHash,
  parsePublicVerifyHash,
  shouldRenderPublicCode,
  shouldRenderPublicTrack,
  shouldRenderPublicVerify,
} from './modules/public/publicRoutes';
import { useAuth } from './lib/AuthProvider';
import { SettingsPage } from './modules/settings/SettingsPage';
import { SuperAdminPage } from './modules/superadmin/SuperAdminPage';
import { useSuperAdmin } from './lib/useSuperAdmin';
import { LockedPlanModule } from './components/LockedPlanModule';
import { Lock } from 'lucide-react';
import { isMarketingRoute } from './lib/marketingRoutes';
import { MarketingRoutePage } from './modules/marketing/MarketingPages';
import { SiteFooter } from './components/SiteFooter';

export default function App() {
  const { t } = useI18n();
  const { session } = useAuth();
  const hasSession = session !== null;
  const { route } = useRouter();
  const { tenant, role, loading } = useTenant();
  const plan = tenant?.plan ?? 'plus';
  const { isSuperAdmin, loading: superLoading } = useSuperAdmin();

  const reportParams = parseReportHash();
  if (reportParams) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <WbReportPage slug={reportParams.slug} />
        </main>
      </div>
    );
  }

  const codeParams = parsePublicCodeHash();
  if (codeParams && shouldRenderPublicCode(hasSession)) {
    const code = codeParams === 'code-empty' ? '' : codeParams.code;
    return (
      <PublicShell title={t('public.track.title')}>
        <TrackPage initialCode={code} />
      </PublicShell>
    );
  }

  const trackParams = parsePublicTrackHash();
  if (trackParams && shouldRenderPublicTrack(hasSession)) {
    const ref = trackParams === 'track-empty' ? '' : trackParams.ref;
    return (
      <PublicShell title={t('public.track.title')}>
        <TrackPage initialRef={ref} />
      </PublicShell>
    );
  }

  const verifyParams = parsePublicVerifyHash();
  if (verifyParams && shouldRenderPublicVerify(hasSession)) {
    const ref = verifyParams === 'verify-empty' ? '' : verifyParams.ref;
    const hash = verifyParams === 'verify-empty' ? '' : verifyParams.hash;
    return (
      <PublicShell title={t('public.verify.title')}>
        <VerifyPage initialRef={ref} initialHash={hash} />
      </PublicShell>
    );
  }

  if (loading || superLoading) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="py-12 text-center text-sm text-slate-600 dark:text-slate-400">{t('common.loading')}</p>
        </main>
      </div>
    );
  }

  const renderPage = () => {
    if (
      role === 'driver' &&
      (route === 'dashboard' || route === 'trips' || route === 'esg' || route === 'whistleblower' || route === 'settings')
    ) {
      return <DriverPage />;
    }

    switch (route) {
      case 'driver':
        if (!isModuleAllowed('driver', plan)) return <LockedPlanModule module="driver" />;
        return <DriverPage />;
      case 'driver/sign':
        if (!isModuleAllowed('driver', plan)) return <LockedPlanModule module="driver" />;
        return <SignPage />;
      case 'dashboard':
        return <DispatcherDashboardPage />;
      case 'esg':
        if (!isModuleAllowed('esg', plan)) return <LockedPlanModule module="esg" />;
        return <EsgPage />;
      case 'whistleblower':
        if (!isModuleAllowed('whistleblower', plan)) return <LockedPlanModule module="whistleblower" />;
        return <WbPage />;
      case 'trips':
        return <TripsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'super-admin':
        if (!isSuperAdmin) return <LockedModule messageKey="superadmin.denied" />;
        return <SuperAdminPage />;
      case 'home':
      case 'faq':
      case 'privacy':
      case 'terms':
        return <MarketingRoutePage route={route} />;
      default:
        return role === 'driver' ? <DriverPage /> : <DispatcherDashboardPage />;
    }
  };

  const marketing = isMarketingRoute(route);

  return (
    <div className="flex min-h-screen flex-col">
      <RoleDefaultRoute role={role} loading={loading} />
      <TrialWorkspaceBanner />
      <InviteLinkWrongAccountBanner />
      <AppHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-8 lg:px-8">
        <WorkspaceExpiredGate>{renderPage()}</WorkspaceExpiredGate>
      </main>
      {marketing ? <SiteFooter className="mt-auto" /> : null}
      {!marketing ? <MobileTabBar /> : null}
    </div>
  );
}

function LockedModule({ messageKey = 'nav.locked' }: { messageKey?: 'nav.locked' | 'superadmin.denied' }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600">
        <Lock className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="max-w-sm text-sm text-slate-600 dark:text-slate-400">{t(messageKey)}</p>
    </div>
  );
}
