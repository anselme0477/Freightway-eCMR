import { useCallback, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { parseDriverCsv } from '../../lib/parseDriverCsv';
import { canManageDriverRoster, canUseAdminDashboard } from '../../lib/appRoles';
import type { AppRole } from '../../lib/useTenant';
import {
  addDriverInvite,
  addOfficeInvite,
  adminResetDriverPin,
  cancelDriverInvite,
  cancelOfficeInvite,
  importDriverInvites,
  listDriverInvites,
  listOfficeInvites,
  listTenantMembers,
  revokeTenantMember,
  rotateDriverJoinCode,
  setMemberRole,
  type DriverInviteRow,
  type OfficeInviteRow,
  type TenantMemberRow,
} from '../../lib/teamRemote';
import { useTenant } from '../../lib/useTenant';

type RosterFilter = 'all' | 'invited' | 'active' | 'revoked';

function formatRpcError(rpc: string, cause: unknown): string {
  const detail =
    typeof cause === 'object' && cause !== null && 'message' in cause && typeof cause.message === 'string'
      ? cause.message
      : 'unknown error';
  return `${rpc}: ${detail}`;
}

export function TeamSettingsPage() {
  const { t } = useI18n();
  const { role } = useTenant();
  const canManage = canManageDriverRoster(role);
  const isAdmin = canUseAdminDashboard(role);
  const [members, setMembers] = useState<TenantMemberRow[]>([]);
  const [invites, setInvites] = useState<DriverInviteRow[]>([]);
  const [officeInvites, setOfficeInvites] = useState<OfficeInviteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [driverName, setDriverName] = useState('');
  const [driverEmail, setDriverEmail] = useState('');
  const [csvText, setCsvText] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RosterFilter>('all');
  const [officeEmail, setOfficeEmail] = useState('');
  const [officeRole, setOfficeRole] = useState<'dispatch' | 'admin'>('dispatch');
  const [roleDraft, setRoleDraft] = useState<Record<string, AppRole>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const errors: string[] = [];
    try {
      try {
        setMembers(await listTenantMembers());
      } catch (cause) {
        errors.push(formatRpcError('list_tenant_members', cause));
        setMembers([]);
      }
      try {
        setInvites(await listDriverInvites());
      } catch (cause) {
        errors.push(formatRpcError('list_driver_invites', cause));
        setInvites([]);
      }
      if (isAdmin) {
        try {
          setOfficeInvites(await listOfficeInvites());
        } catch (cause) {
          errors.push(formatRpcError('list_office_invites', cause));
          setOfficeInvites([]);
        }
      } else {
        setOfficeInvites([]);
      }
      if (errors.length > 0) {
        setError(errors.join(' · '));
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (canManage) void load();
    else setLoading(false);
  }, [canManage, load]);

  const pendingInvites = useMemo(
    () => invites.filter((invite) => invite.status === 'pending'),
    [invites],
  );

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = (text: string) => !q || text.toLowerCase().includes(q);

    const memberRows = members
      .filter((member) => {
        if (filter === 'invited') return false;
        if (filter === 'active' && member.status !== 'active') return false;
        if (filter === 'revoked' && member.status !== 'revoked') return false;
        return matches(`${member.email} ${member.role}`);
      })
      .map((member) => ({ kind: 'member' as const, member }));

    const inviteRows = pendingInvites
      .filter(() => filter === 'all' || filter === 'invited')
      .filter((invite) => matches(`${invite.displayName} ${invite.email}`))
      .map((invite) => ({ kind: 'invite' as const, invite }));

    return [...inviteRows, ...memberRows];
  }, [members, pendingInvites, search, filter]);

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

  const handleAddDriver = async () => {
    setError(null);
    setMessage(null);
    try {
      await addDriverInvite(driverEmail, driverName);
      setDriverName('');
      setDriverEmail('');
      setMessage(t('team.driverAdded'));
      await load();
    } catch (err) {
      const detail =
        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : '';
      setError(detail || t('team.addDriverError'));
    }
  };

  const handleImportCsv = async () => {
    setError(null);
    setMessage(null);
    const rows = parseDriverCsv(csvText);
    if (rows.length === 0) {
      setError(t('team.importEmpty'));
      return;
    }
    try {
      const count = await importDriverInvites(rows);
      setCsvText('');
      setMessage(t('team.importDone', { n: count }));
      await load();
    } catch {
      setError(t('team.importError'));
    }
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

  const handleCancelInvite = async (inviteId: string) => {
    if (!window.confirm(t('team.cancelInviteConfirm'))) return;
    setError(null);
    try {
      await cancelDriverInvite(inviteId);
      await load();
      setMessage(t('team.inviteCanceled'));
    } catch {
      setError(t('team.cancelInviteError'));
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

  const handleAddOfficeInvite = async () => {
    setError(null);
    setMessage(null);
    try {
      await addOfficeInvite(officeEmail, officeRole);
      setOfficeEmail('');
      setMessage(t('team.office.invited'));
      await load();
    } catch (err) {
      const detail =
        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : '';
      setError(detail || t('common.error'));
    }
  };

  const handleCancelOfficeInvite = async (inviteId: string) => {
    setError(null);
    try {
      await cancelOfficeInvite(inviteId);
      await load();
    } catch {
      setError(t('common.error'));
    }
  };

  const handleSaveMemberRole = async (userId: string) => {
    const next = roleDraft[userId];
    if (!next) return;
    setError(null);
    try {
      await setMemberRole(userId, next);
      setMessage(t('team.office.roleSaved'));
      await load();
    } catch {
      setError(t('common.error'));
    }
  };

  if (!canManage) {
    return <p className="text-sm text-slate-600 dark:text-slate-400">{t('team.adminOnly')}</p>;
  }

  const pendingOffice = officeInvites.filter((row) => row.status === 'pending');

  return (
    <div className="space-y-8">
      {isAdmin && (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t('team.office.title')}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('team.office.subtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <input
              type="email"
              value={officeEmail}
              onChange={(e) => setOfficeEmail(e.target.value)}
              placeholder={t('team.office.email')}
              className="min-w-[12rem] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-950"
            />
            <select
              value={officeRole}
              onChange={(e) => setOfficeRole(e.target.value as 'dispatch' | 'admin')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-950"
              aria-label={t('team.office.role')}
            >
              <option value="dispatch">{t('team.office.roleDispatch')}</option>
              <option value="admin">{t('team.office.roleAdmin')}</option>
            </select>
            <button
              type="button"
              onClick={() => void handleAddOfficeInvite()}
              className="rounded-lg bg-ocean-600 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-700"
            >
              {t('team.office.invite')}
            </button>
          </div>
          {pendingOffice.length === 0 ? (
            <p className="text-sm text-slate-500">{t('team.office.empty')}</p>
          ) : (
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {pendingOffice.map((row) => (
                <li key={row.inviteId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{row.email}</p>
                    <p className="text-xs text-slate-500">
                      {row.role === 'admin' ? t('team.role.admin') : t('team.role.dispatch')} · {t('team.status.invited')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCancelOfficeInvite(row.inviteId)}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-600"
                  >
                    {t('team.cancelInvite')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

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

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t('team.addDriver.title')}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('team.addDriver.subtitle')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('team.addDriver.name')}
            <input
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('team.addDriver.email')}
            <input
              type="email"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
              value={driverEmail}
              onChange={(e) => setDriverEmail(e.target.value)}
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => void handleAddDriver()}
          className="rounded-lg bg-ocean-600 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-700"
        >
          {t('team.addDriver.submit')}
        </button>

        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t('team.import.title')}</h3>
          <p className="mt-1 text-xs text-slate-500">{t('team.import.hint')}</p>
          <textarea
            rows={4}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-600 dark:bg-slate-950"
            placeholder={t('team.import.placeholder')}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
          />
          <button
            type="button"
            onClick={() => void handleImportCsv()}
            className="mt-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-600"
          >
            {t('team.import.submit')}
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t('team.members.title')}</h2>
        <div className="flex flex-wrap gap-2">
          {(['all', 'invited', 'active', 'revoked'] as RosterFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                filter === key
                  ? 'bg-ocean-600 text-white'
                  : 'border border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-400'
              }`}
            >
              {t(`team.filter.${key}`)}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('team.search.placeholder')}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-950 sm:max-w-md"
        />
        {loading && <p className="text-sm text-slate-500">{t('common.loading')}</p>}
        {!loading && visibleRows.length === 0 && (
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('team.members.empty')}</p>
        )}
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {visibleRows.map((row) => {
            if (row.kind === 'invite') {
              const invite = row.invite;
              return (
                <li key={invite.inviteId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{invite.displayName}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{invite.email}</p>
                    <p className="text-xs text-slate-500">
                      {t('team.role.driver')} · {t('team.status.invited')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCancelInvite(invite.inviteId)}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-600"
                  >
                    {t('team.cancelInvite')}
                  </button>
                </li>
              );
            }
            const member = row.member;
            return (
              <li key={member.userId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{member.email}</p>
                  <p className="text-xs text-slate-500">
                    {member.role === 'admin'
                      ? t('team.role.admin')
                      : member.role === 'dispatch'
                        ? t('team.role.dispatch')
                        : t('team.role.driver')}{' '}
                    · {member.status === 'active' ? t('team.status.active') : t('team.status.revoked')}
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
                {member.status === 'active' && member.role !== 'driver' && isAdmin && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={roleDraft[member.userId] ?? member.role}
                      onChange={(e) =>
                        setRoleDraft((prev) => ({ ...prev, [member.userId]: e.target.value as AppRole }))
                      }
                      className="rounded-md border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-950"
                      aria-label={t('team.office.promote')}
                    >
                      <option value="admin">{t('team.role.admin')}</option>
                      <option value="dispatch">{t('team.role.dispatch')}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleSaveMemberRole(member.userId)}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-600"
                    >
                      {t('team.office.saveRole')}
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
            );
          })}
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