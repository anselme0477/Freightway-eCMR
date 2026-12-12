import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { LandingShell } from './LandingShell';
import { useAuth } from '../lib/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { formatJoinCodeError, formatSignInError } from '../lib/authErrors';
import { acceptJoinCode, tryAcceptOfficeInvite } from '../lib/teamRemote';
import { clearPendingJoinCode, readPendingJoinCode } from '../lib/joinCodeStorage';
import { supabase } from '../lib/supabase';
import { useRouter } from '../lib/router';
import { useLandingHeroActions } from '../lib/landingHeroContext';
import { PublicMarketingLayout } from './PublicMarketingLayout';
import { MarketingRoutePage } from '../modules/marketing/MarketingPages';

const PORTAL_KEY = 'fw-auth-portal';
export type AuthPortal = 'company' | 'driver';

type Mode = 'signIn' | 'signUp' | 'onboard' | 'join';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading: authLoading } = useAuth();
  const hash = window.location.hash.replace(/^#/, '');
  const pathOnly = hash.split('?')[0] ?? '';
  const isPublic =
    pathOnly.startsWith('report') ||
    pathOnly === 'track' ||
    pathOnly.startsWith('track') ||
    pathOnly === 'verify' ||
    pathOnly.startsWith('verify');

  if (isPublic) return <>{children}</>;
  if (authLoading) {
    return (
      <AuthenticatedLanding>
        <AuthShell messageKey="common.loading" />
      </AuthenticatedLanding>
    );
  }
  if (!session) return <PreAuthLanding />;
  return <TenantOnboardingGate>{children}</TenantOnboardingGate>;
}

type AuthJump = { portal: AuthPortal; mode: Mode };

function PreAuthLanding() {
  const [jump, setJump] = useState<AuthJump | null>(null);
  const { route } = useRouter();

  if (route === 'faq' || route === 'privacy' || route === 'terms') {
    return (
      <PublicMarketingLayout>
        <MarketingRoutePage route={route} />
      </PublicMarketingLayout>
    );
  }

  return (
    <LandingShell
      onStartTrial={() => {
        savePortal('company');
        setJump({ portal: 'company', mode: 'signUp' });
      }}
      onSignIn={() => {
        savePortal('company');
        setJump({ portal: 'company', mode: 'signIn' });
      }}
      onDriver={() => {
        savePortal('driver');
        setJump({ portal: 'driver', mode: 'signIn' });
      }}
    >
      <AuthPortalShell jump={jump} />
    </LandingShell>
  );
}

function AuthenticatedLanding({ children }: { children: ReactNode }) {
  const noop = () => undefined;
  return (
    <LandingShell onStartTrial={noop} onSignIn={noop} onDriver={noop} showHeroActions={false}>
      {children}
    </LandingShell>
  );
}

function TenantOnboardingGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [checking, setChecking] = useState(true);
  const [hasMembership, setHasMembership] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!user) {
        if (active) {
          setHasMembership(false);
          setChecking(false);
        }
        return;
      }
      await tryAcceptOfficeInvite().catch(() => undefined);
      const { data, error } = await supabase.rpc('user_has_active_membership');
      if (active) {
        setHasMembership(!error && data === true);
        setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  if (checking) {
    return (
      <AuthenticatedLanding>
        <AuthShell messageKey="common.loading" />
      </AuthenticatedLanding>
    );
  }
  if (!hasMembership) {
    return (
      <AuthenticatedLanding>
        <PostAuthSetup />
      </AuthenticatedLanding>
    );
  }
  return <>{children}</>;
}

function PostAuthSetup() {
  const portal = readPortal();
  const pendingCode = readPendingJoinCode();
  if (pendingCode) {
    savePortal('driver');
  }
  if (portal === 'driver' || pendingCode) {
    return <JoinCompanyForm initialCode={pendingCode ?? ''} />;
  }
  return <AuthForm initialMode="onboard" portal="company" />;
}

function AuthPortalShell({ jump }: { jump: AuthJump | null }) {
  const { t } = useI18n();
  const heroActions = useLandingHeroActions();
  const [portal, setPortal] = useState<AuthPortal | null>(() => jump?.portal ?? readPortal());
  const [formMode, setFormMode] = useState<Mode>(jump?.mode ?? 'signIn');
  const pendingCode = readPendingJoinCode();

  useEffect(() => {
    if (pendingCode) {
      savePortal('driver');
      setPortal('driver');
    }
  }, [pendingCode]);

  useEffect(() => {
    if (!jump) return;
    savePortal(jump.portal);
    setPortal(jump.portal);
    setFormMode(jump.mode);
  }, [jump]);

  if (!portal) {
    if (heroActions && !jump) {
      return (
        <div className="space-y-3 py-2">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">{t('auth.portal.idleTitle')}</h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{t('auth.portal.idleHint')}</p>
          <p className="text-xs text-slate-500 dark:text-slate-500">{t('auth.portal.rolesAfterSignIn')}</p>
        </div>
      );
    }

    return (
      <>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{t('auth.portal.title')}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('auth.portal.subtitle')}</p>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-500">{t('auth.portal.rolesAfterSignIn')}</p>
        <div className="mt-6 grid gap-3">
          <button
            type="button"
            onClick={() => {
              savePortal('company');
              setPortal('company');
            }}
            className="rounded-lg border border-ocean-600 px-4 py-3 text-left hover:bg-ocean-50 dark:hover:bg-ocean-950/30"
          >
            <span className="block font-semibold text-slate-900 dark:text-white">{t('auth.portal.company')}</span>
            <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">{t('auth.portal.companyHint')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              savePortal('driver');
              setPortal('driver');
            }}
            className="rounded-lg border border-slate-300 px-4 py-3 text-left hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
          >
            <span className="block font-semibold text-slate-900 dark:text-white">{t('auth.portal.driver')}</span>
            <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">{t('auth.portal.driverHint')}</span>
          </button>
        </div>
      </>
    );
  }

  return <AuthForm key={`${portal}-${formMode}`} initialMode={formMode} portal={portal} />;
}

function AuthForm({ initialMode, portal }: { initialMode: Mode; portal: AuthPortal }) {
  const { t } = useI18n();
  const { signIn, signUp, signOut } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const title =
    portal === 'driver'
      ? mode === 'onboard'
        ? t('auth.title')
        : t('auth.driver.title')
      : t('auth.title');
  const subtitle = portal === 'driver' ? t('auth.driver.subtitle') : t('auth.subtitle');

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'signIn') {
        await signIn(email.trim(), password);
      } else if (mode === 'signUp') {
        await signUp(email.trim(), password);
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session) {
          setError(t('auth.signUpCheckEmail'));
          setMode('signIn');
          return;
        }
        if (portal === 'driver') {
          setMode('join');
        } else {
          setMode('onboard');
        }
      } else if (mode === 'onboard') {
        const { error: rpcError } = await supabase.rpc('register_tenant_for_user', {
          p_company_name: companyName.trim(),
        });
        if (rpcError) throw rpcError;
        window.location.reload();
      }
    } catch (err) {
      setError(formatSignInError(err, t));
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'join') {
    return <JoinCompanyForm initialCode={readPendingJoinCode() ?? ''} onBack={() => setMode('signIn')} />;
  }

  return (
    <>
      {portal === 'driver' && (
        <p className="mb-3 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {t('auth.driver.portalBadge')}
        </p>
      )}
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{title}</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>

      <form className="mt-6 space-y-4" onSubmit={(e) => void onSubmit(e)}>
        {mode === 'onboard' && portal === 'company' && (
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('auth.company')}
            <input
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </label>
        )}
        {mode !== 'onboard' && (
          <>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('auth.email')}
              <input
                type="email"
                required
                autoComplete="email"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('auth.password')}
              <input
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          </>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-ocean-600 px-4 py-2.5 font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
        >
          {mode === 'signIn' && t('auth.signIn')}
          {mode === 'signUp' && t('auth.signUp')}
          {mode === 'onboard' && t('auth.createCompany')}
        </button>
      </form>

      <div className="mt-4 flex flex-col gap-2 text-center text-sm">
        {mode === 'signIn' && (
          <>
            <button type="button" className="text-ocean-700 hover:underline" onClick={() => setMode('signUp')}>
              {portal === 'driver' ? t('auth.driver.needAccount') : t('auth.needAccount')}
            </button>
            {portal === 'driver' && (
              <button type="button" className="text-ocean-700 hover:underline" onClick={() => setMode('join')}>
                {t('auth.driver.haveCode')}
              </button>
            )}
          </>
        )}
        {mode === 'signUp' && (
          <button type="button" className="text-ocean-700 hover:underline" onClick={() => setMode('signIn')}>
            {t('auth.haveAccount')}
          </button>
        )}
        {(mode === 'onboard' || mode === 'signUp') && (
          <button type="button" className="text-slate-500 hover:underline" onClick={() => void signOut()}>
            {t('auth.signOut')}
          </button>
        )}
        <button
          type="button"
          className="text-slate-400 hover:underline"
          onClick={() => {
            sessionStorage.removeItem(PORTAL_KEY);
            window.location.reload();
          }}
        >
          {t('auth.portal.switch')}
        </button>
      </div>
    </>
  );
}

function JoinCompanyForm({ initialCode, onBack }: { initialCode: string; onBack?: () => void }) {
  const { t } = useI18n();
  const { user, signOut } = useAuth();
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await acceptJoinCode(code);
      clearPendingJoinCode();
      sessionStorage.removeItem(UNLOCK_KEY);
      window.location.reload();
    } catch (err) {
      setError(formatJoinCodeError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="mb-3 inline-block rounded-full bg-ocean-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ocean-800 dark:bg-ocean-950 dark:text-ocean-200">
        {t('auth.driver.portalBadge')}
      </p>
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{t('auth.join.title')}</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('auth.join.subtitle')}</p>
      <p className="mt-2 rounded-lg border border-ocean-200 bg-ocean-50/80 px-3 py-2 text-xs text-ocean-900 dark:border-ocean-800 dark:bg-ocean-950/40 dark:text-ocean-100">
        {t('auth.join.driverOnlyHint')}
      </p>
      {user?.email && (
        <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('auth.join.signedInAs', { email: user.email })}
        </p>
      )}
      <form className="mt-6 space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('auth.join.code')}
          <input
            required
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono uppercase tracking-widest dark:border-slate-600 dark:bg-slate-950"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-ocean-600 px-4 py-2.5 font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
        >
          {t('auth.join.submit')}
        </button>
      </form>
      <div className="mt-4 flex flex-col gap-2 text-center text-sm">
        {onBack && (
          <button type="button" className="text-ocean-700 hover:underline" onClick={onBack}>
            {t('common.back')}
          </button>
        )}
        <button type="button" className="text-slate-500 hover:underline" onClick={() => void signOut()}>
          {t('auth.signOut')}
        </button>
      </div>
    </>
  );
}

const UNLOCK_KEY = 'fw-driver-pin-unlocked';

function readPortal(): AuthPortal | null {
  const raw = sessionStorage.getItem(PORTAL_KEY);
  return raw === 'company' || raw === 'driver' ? raw : null;
}

function savePortal(portal: AuthPortal) {
  sessionStorage.setItem(PORTAL_KEY, portal);
}

function AuthShell({ messageKey }: { messageKey: 'common.loading' }) {
  const { t } = useI18n();
  return <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-400">{t(messageKey)}</p>;
}