import { type FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../lib/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { supabase } from '../lib/supabase';

type Mode = 'signIn' | 'signUp' | 'onboard';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading: authLoading } = useAuth();
  const hash = window.location.hash.replace(/^#/, '');
  const isPublic =
    hash.startsWith('report') ||
    hash === 'track' ||
    hash.startsWith('track?') ||
    hash === 'verify' ||
    hash.startsWith('verify?');

  if (isPublic) return <>{children}</>;
  if (authLoading) return <AuthShell messageKey="common.loading" />;
  if (!session) return <AuthForm initialMode="signIn" />;
  return <TenantOnboardingGate>{children}</TenantOnboardingGate>;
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
      const { data, error } = await supabase
        .from('tenant_memberships')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (active) {
        setHasMembership(!error && !!data);
        setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  if (checking) return <AuthShell messageKey="common.loading" />;
  if (!hasMembership) return <AuthForm initialMode="onboard" />;
  return <>{children}</>;
}

function AuthShell({ messageKey }: { messageKey: 'common.loading' }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <p className="text-sm text-slate-600 dark:text-slate-400">{t(messageKey)}</p>
    </div>
  );
}

function AuthForm({ initialMode }: { initialMode: Mode }) {
  const { t } = useI18n();
  const { signIn, signUp, signOut } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'signIn') {
        await signIn(email.trim(), password);
      } else if (mode === 'signUp') {
        await signUp(email.trim(), password);
        setMode('onboard');
      } else {
        const { error: rpcError } = await supabase.rpc('register_tenant_for_user', {
          p_company_name: companyName.trim(),
        });
        if (rpcError) throw rpcError;
        window.location.reload();
      }
    } catch {
      setError(t('auth.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{t('auth.title')}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('auth.subtitle')}</p>

        <form className="mt-6 space-y-4" onSubmit={(e) => void onSubmit(e)}>
          {mode === 'onboard' && (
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
            <button type="button" className="text-ocean-700 hover:underline" onClick={() => setMode('signUp')}>
              {t('auth.needAccount')}
            </button>
          )}
          {mode === 'signUp' && (
            <button type="button" className="text-ocean-700 hover:underline" onClick={() => setMode('signIn')}>
              {t('auth.haveAccount')}
            </button>
          )}
          {mode === 'onboard' && (
            <button type="button" className="text-slate-500 hover:underline" onClick={() => void signOut()}>
              {t('auth.signOut')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}