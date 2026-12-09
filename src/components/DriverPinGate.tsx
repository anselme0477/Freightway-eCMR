import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useAuth } from '../lib/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { fetchDriverPinStatus, setDriverPin, verifyDriverPin } from '../lib/driverPinRemote';
import { useTenant } from '../lib/useTenant';

const IDLE_MS = 10 * 60 * 1000;
const UNLOCK_KEY = 'fw-driver-pin-unlocked';

type Props = {
  children: React.ReactNode;
};

export function DriverPinGate({ children }: Props) {
  const { role, loading: tenantLoading } = useTenant();
  const { signOut } = useAuth();
  const [unlocked, setUnlocked] = useState(() => sessionStorage.getItem(UNLOCK_KEY) === '1');
  const [mustSet, setMustSet] = useState(true);
  const [locked, setLocked] = useState(false);
  const [checking, setChecking] = useState(true);

  const lock = useCallback(() => {
    sessionStorage.removeItem(UNLOCK_KEY);
    setUnlocked(false);
  }, []);

  const refreshStatus = useCallback(async () => {
    const status = await fetchDriverPinStatus();
    setMustSet(status.mustSetPin);
    setLocked(status.isLocked);
    if (status.mustSetPin) {
      lock();
    }
  }, [lock]);

  useEffect(() => {
    if (tenantLoading || role !== 'driver') {
      setChecking(false);
      return;
    }
    void refreshStatus()
      .catch(() => undefined)
      .finally(() => setChecking(false));
  }, [tenantLoading, role, refreshStatus]);

  useEffect(() => {
    if (role !== 'driver' || !unlocked) return;
    let timer = window.setTimeout(lock, IDLE_MS);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(lock, IDLE_MS);
    };
    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [role, unlocked, lock]);

  if (tenantLoading || checking || role !== 'driver') {
    return <>{children}</>;
  }

  if (unlocked && !mustSet) {
    return <>{children}</>;
  }

  return (
    <DriverPinScreen
      mustSet={mustSet}
      locked={locked}
      onUnlocked={() => {
        sessionStorage.setItem(UNLOCK_KEY, '1');
        setUnlocked(true);
        void refreshStatus();
      }}
      onSignOut={() => void signOut()}
    />
  );
}

function DriverPinScreen({
  mustSet,
  locked,
  onUnlocked,
  onSignOut,
}: {
  mustSet: boolean;
  locked: boolean;
  onUnlocked: () => void;
  onSignOut: () => void;
}) {
  const { t } = useI18n();
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mustSet) {
        if (pin !== confirm) {
          setError(t('driver.pin.mismatch'));
          return;
        }
        await setDriverPin(pin);
        onUnlocked();
        return;
      }
      const ok = await verifyDriverPin(pin);
      if (!ok) {
        setError(t('driver.pin.wrong'));
        return;
      }
      onUnlocked();
    } catch {
      setError(locked ? t('driver.pin.locked') : t('driver.pin.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          {mustSet ? t('driver.pin.setTitle') : t('driver.pin.enterTitle')}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {mustSet ? t('driver.pin.setSubtitle') : t('driver.pin.enterSubtitle')}
        </p>
        <form className="mt-6 space-y-4" onSubmit={(e) => void onSubmit(e)}>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('driver.pin.label')}
            <input
              type="password"
              inputMode="numeric"
              autoComplete={mustSet ? 'new-password' : 'current-password'}
              pattern="\d{4,6}"
              maxLength={6}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-center text-lg tracking-widest dark:border-slate-600 dark:bg-slate-950"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
          {mustSet && (
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('driver.pin.confirm')}
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                pattern="\d{4,6}"
                maxLength={6}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-center text-lg tracking-widest dark:border-slate-600 dark:bg-slate-950"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </label>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy || locked}
            className="w-full rounded-lg bg-ocean-600 px-4 py-2.5 font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
          >
            {mustSet ? t('driver.pin.save') : t('driver.pin.unlock')}
          </button>
        </form>
        <button type="button" className="mt-4 w-full text-sm text-slate-500 hover:underline" onClick={onSignOut}>
          {t('auth.signOut')}
        </button>
      </div>
    </div>
  );
}