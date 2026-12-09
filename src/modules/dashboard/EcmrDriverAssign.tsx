import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import {
  assignEcmrToDriver,
  fetchEcmrDriverAssignment,
  fetchTenantDrivers,
  type EcmrAssignmentInfo,
  type TenantDriverOption,
} from '../ecmr/ecmrRemote';

type Props = {
  ecmrId: string;
};

export function EcmrDriverAssign({ ecmrId }: Props) {
  const { t } = useI18n();
  const [drivers, setDrivers] = useState<TenantDriverOption[]>([]);
  const [assignment, setAssignment] = useState<EcmrAssignmentInfo | null>(null);
  const [driverUserId, setDriverUserId] = useState('');
  const [driverQuery, setDriverQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([fetchTenantDrivers(), fetchEcmrDriverAssignment(ecmrId)])
      .then(([driverList, current]) => {
        if (!active) return;
        setDrivers(driverList);
        setAssignment(current);
        setDriverUserId(current?.driverUserId ?? driverList[0]?.userId ?? '');
      })
      .catch(() => {
        if (active) setError(t('dash.assign.error'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ecmrId, t]);

  const handleAssign = async () => {
    if (!driverUserId) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await assignEcmrToDriver(ecmrId, driverUserId);
      const current = await fetchEcmrDriverAssignment(ecmrId);
      setAssignment(current);
      setMessage(t('dash.assign.success'));
    } catch (cause) {
      const detail =
        typeof cause === 'object' && cause !== null && 'message' in cause && typeof cause.message === 'string'
          ? cause.message
          : null;
      setError(detail ?? t('dash.assign.error'));
    } finally {
      setSaving(false);
    }
  };

  const filteredDrivers = drivers.filter((driver) =>
    driver.email.toLowerCase().includes(driverQuery.trim().toLowerCase()),
  );

  if (loading) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">{t('common.loading')}</p>;
  }

  return (
    <div className="space-y-3" aria-labelledby="assign-driver-heading">
      <h3 id="assign-driver-heading" className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {t('dash.assign.title')}
      </h3>

      {assignment && !assignment.dutyCompletedAt && (
        <p className="text-sm text-slate-700 dark:text-slate-300">
          {t('dash.assign.current', { email: assignment.driverEmail })}
        </p>
      )}

      {assignment?.dutyCompletedAt && (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {t('dash.assign.dutyDone', { email: assignment.driverEmail })}
        </p>
      )}

      {drivers.length === 0 ? (
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('dash.assign.none')}</p>
      ) : (
        <>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            {t('team.search.placeholder')}
            <input
              type="search"
              value={driverQuery}
              onChange={(event) => setDriverQuery(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            {t('dash.assign.driver')}
            <select
              value={driverUserId}
              onChange={(event) => setDriverUserId(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {(filteredDrivers.length > 0 ? filteredDrivers : drivers).map((driver) => (
                <option key={driver.userId} value={driver.userId}>
                  {driver.email}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={saving || !driverUserId}
            onClick={() => void handleAssign()}
            className="w-full rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
          >
            {t('dash.assign.submit')}
          </button>
        </>
      )}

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