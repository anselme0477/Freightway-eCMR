import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import {
  adminResetDriverPin,
  listTenantMembers,
  revokeTenantMember,
  rotateDriverJoinCode,
  type TenantMemberRow,
} from '../../lib/teamRemote';
import { useTenant } from '../../lib/useTenant';

export function TeamSettingsPage() {
  const { t } = useI18n();
  const { role } = useTenant();
  const canManage = role === 'owner' || role === 'dispatcher';
  const [members, setMembers] = useState<TenantMemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setMembers(await listTenantMembers());
    } catch {
      setError(t('team.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (canManage) void load();
    else setLoading(false);
  }, [canManage, load]);

  const handleRotate = async () => {
    setError(null);
    setMessage(null);
    try {
      const code = await rotateDriverJoinCode();
      setJoinCode(code);
      setMessage(t('team.codeRotated'));
    } catch (err) {
      const detail =
        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : '';
      setError(detail ? `${t('team.codeError')} (${detail})` : t('team.codeError'));
    }
  };

  const copyJoinLink = () => {
    if (!joinCode) return;
    const url = `${window.location.origin}${window.location.pathname}#join?code=${encodeURIComponent(joinCode)}`;
    void navigator.clipboard.writeText(url);
    setMessage(t('team.linkCopied'));
  };

  const handleRevoke = async (userId: string) => {
    if (!window.confirm(t('team.revokeConfirm'))) return;
    setError(null);
    try {
      await revokeTenantMember(userId);
      await load();
      setMessage(t('team.revoked'));
    } catch {
      setError(t('team.revokeError'));
    }
  };

  const handleResetPin = async (userId: string) => {
    setError(null);
    try {
      await adminResetDriverPin(userId);
      setMessage(t('team.pinReset'));
    } catch {
      setError(t('team.pinResetError'));
    }
  };

  if (!canManage) {
    return <p className="text-sm text-slate-600 dark:text-slate-400">{t('team.ownerOnly')}</p>;
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t('team.join.title')}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('team.join.subtitle')}</p>
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t('team.join.stepsTitle')}</h3>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-400">
          <li>{t('team.dispatcher.step1')}</li>
          <li>{t('team.dispatcher.step2')}</li>
          <li>{t('team.dispatcher.step3')}</li>
          <li>{t('team.dispatcher.step4')}</li>
        </ol>
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          {t('team.join.warningDispatcher')}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-500">{t('team.resetPinHint')}</p>
        <button
          type="button"
          onClick={() => void handleRotate()}
          className="rounded-lg bg-ocean-600 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-700"
        >
          {t('team.join.rotate')}
        </button>
        {joinCode && (
          <div className="rounded-lg border border-ocean-200 bg-ocean-50/60 p-4 dark:border-ocean-800 dark:bg-ocean-950/40">
            <p className="text-xs font-semibold uppercase text-slate-500">{t('team.join.showOnce')}</p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-widest text-slate-900 dark:text-white">{joinCode}</p>
            <button type="button" onClick={copyJoinLink} className="mt-3 text-sm font-semibold text-ocean-700 hover:underline">
              {t('team.join.copyLink')}
            </button>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t('team.members.title')}</h2>
        {loading && <p className="text-sm text-slate-500">{t('common.loading')}</p>}
        {!loading && members.length === 0 && (
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('team.members.empty')}</p>
        )}
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {members.map((member) => (
            <li key={member.userId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-medium text-slate-900 dark:text-white">{member.email}</p>
                <p className="text-xs text-slate-500">
                  {member.role === 'owner'
                    ? t('team.role.owner')
                    : member.role === 'dispatcher'
                      ? t('team.role.dispatcher')
                      : t('team.role.driver')}{' '}
                  ·{' '}
                  {member.status === 'active' ? t('team.status.active') : t('team.status.revoked')}
                </p>
              </div>
              {member.status === 'active' && member.role === 'driver' && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleResetPin(member.userId)}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-600"
                  >
                    {t('team.resetPin')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRevoke(member.userId)}
                    className="rounded-md border border-danger-300 px-3 py-1.5 text-xs font-semibold text-danger-700 dark:border-danger-700 dark:text-danger-300"
                  >
                    {t('team.revoke')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {message && (
        <p role="status" className="text-sm font-medium text-success-700 dark:text-success-500">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-danger-700 dark:text-danger-300">
          {error}
        </p>
      )}
    </div>
  );
}