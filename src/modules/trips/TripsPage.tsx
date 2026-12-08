import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useRouter } from '../../lib/router';
import { CreateTripModal } from './CreateTripModal';
import { WAIT_ALERT_MINUTES, getLastMilestone, getWaitingMinutes } from './tripMetrics';
import { loadTrips, saveTrips } from './tripStorage';
import type { Trip } from './types';

const CLOCK_TICK_MS = 30_000;

export function TripsPage() {
  const { t } = useI18n();
  const { navigate } = useRouter();
  const [trips, setTrips] = useState<Trip[]>(loadTrips);
  const [creating, setCreating] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const activeTrips = useMemo(() => trips.filter((trip) => trip.status === 'active'), [trips]);

  const rows = useMemo(
    () =>
      activeTrips.map((trip) => ({
        trip,
        wait: getWaitingMinutes(trip, now),
        lastMilestone: getLastMilestone(trip),
      })),
    [activeTrips, now],
  );

  const waits = rows.map((row) => row.wait).filter((wait): wait is number => wait !== null);
  const alertCount = waits.filter((wait) => wait > WAIT_ALERT_MINUTES).length;
  const averageWait = waits.length ? Math.round(waits.reduce((sum, wait) => sum + wait, 0) / waits.length) : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300 sm:flex-row sm:items-center sm:justify-between">
        <p>{t('trips.demoBanner')}</p>
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="shrink-0 rounded-lg bg-ocean-600 px-3 py-2 text-xs font-semibold text-white hover:bg-ocean-700"
        >
          {t('trips.goDashboard')}
        </button>
      </div>
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{t('trips.title')}</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('trips.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-ocean-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 dark:focus:ring-offset-slate-950"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('trips.add')}
        </button>
      </section>

      <section className="grid gap-4 sm:grid-cols-3" aria-label={t('trips.title')}>
        <KpiCard label={t('trips.kpi.active')} value={String(activeTrips.length)} />
        <KpiCard
          label={t('trips.kpi.alerts')}
          value={String(alertCount)}
          tone={alertCount > 0 ? 'danger' : 'neutral'}
        />
        <KpiCard
          label={t('trips.kpi.avgWait')}
          value={averageWait === null ? t('trips.notArrived') : t('trips.minutes', { n: averageWait })}
        />
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {activeTrips.length === 0 && <StateMessage text={t('trips.empty')} />}

        {activeTrips.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3">{t('trips.col.route')}</th>
                    <th className="px-4 py-3">{t('trips.col.plate')}</th>
                    <th className="px-4 py-3">{t('trips.col.adr')}</th>
                    <th className="px-4 py-3">{t('trips.col.wait')}</th>
                    <th className="px-4 py-3">{t('trips.col.status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map(({ trip, wait, lastMilestone }) => {
                    const overThreshold = wait !== null && wait > WAIT_ALERT_MINUTES;
                    return (
                      <tr key={trip.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-4 py-3 font-medium">{`${trip.origin} → ${trip.destination}`}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{trip.plate}</td>
                        <td className="whitespace-nowrap px-4 py-3">{trip.adr_code}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {wait === null ? (
                            <span className="text-slate-500 dark:text-slate-400">{t('trips.notArrived')}</span>
                          ) : (
                            <span
                              className={
                                overThreshold
                                  ? 'rounded-full bg-danger-100 px-2.5 py-0.5 font-semibold text-danger-700 dark:bg-danger-900/50 dark:text-danger-300'
                                  : 'font-medium'
                              }
                            >
                              {t('trips.minutes', { n: wait })}
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {lastMilestone ? t(`driver.step.${lastMilestone}`) : t('trips.notArrived')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {t('trips.threshold')}
            </p>
          </>
        )}
      </section>

      {creating && (
        <CreateTripModal
          onClose={() => setCreating(false)}
          onCreated={(trip) => {
            const next = [...trips, trip];
            saveTrips(next);
            setTrips(next);
            setCreating(false);
          }}
        />
      )}
    </div>
  );
}

function StateMessage({ text }: { text: string }) {
  return <p className="px-6 py-12 text-center text-sm text-slate-600 dark:text-slate-400">{text}</p>;
}

function KpiCard({ label, value, tone = 'neutral' }: { label: string; value: string; tone?: 'neutral' | 'danger' }) {
  return (
    <div className="animate-fade-in rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <p className="text-sm text-slate-600 dark:text-slate-400">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${tone === 'danger' ? 'text-danger-600 dark:text-danger-300' : ''}`}>{value}</p>
    </div>
  );
}
