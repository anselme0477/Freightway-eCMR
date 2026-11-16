import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { supabase } from '../../lib/supabase';
import { calculateEmissionsKg, formatTonnes } from '../../lib/emissions';
import type { VehicleType } from '../trips/types';

type LoadState = 'loading' | 'ready' | 'error';

type CompletedTrip = {
  id: string;
  origin: string;
  destination: string;
  plate: string;
  vehicle_type: VehicleType;
  distance_km: number;
  completed_at: string;
};

const VEHICLE_COLORS: Record<VehicleType, string> = {
  artic_diesel: '#0284c7',
  rigid_diesel: '#059669',
  artic_hybrid: '#f59e0b',
  rigid_electric: '#34d399',
};

export function EsgPage() {
  const { t } = useI18n();
  const [trips, setTrips] = useState<CompletedTrip[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');

  const loadTrips = useCallback(async () => {
    const { data, error } = await supabase
      .from('trips')
      .select('id, origin, destination, plate, vehicle_type, distance_km, completed_at')
      .eq('status', 'completed')
      .order('completed_at', { ascending: true });

    if (error || !Array.isArray(data)) {
      setLoadState('error');
      return;
    }
    setTrips(data as CompletedTrip[]);
    setLoadState('ready');
  }, []);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  const tripEmissions = useMemo(
    () =>
      trips.map((trip) => ({
        ...trip,
        co2kg: calculateEmissionsKg(trip.vehicle_type, trip.distance_km),
        month: trip.completed_at ? new Date(trip.completed_at).toISOString().slice(0, 7) : '—',
        route: `${trip.origin} → ${trip.destination}`,
      })),
    [trips],
  );

  const totalCo2Kg = tripEmissions.reduce((sum, trip) => sum + trip.co2kg, 0);
  const totalKm = tripEmissions.reduce((sum, trip) => sum + trip.distance_km, 0);
  const intensity = totalKm > 0 ? totalCo2Kg / totalKm : 0;

  const byVehicleData = useMemo(() => {
    const map = new Map<VehicleType, number>();
    for (const trip of tripEmissions) {
      map.set(trip.vehicle_type, (map.get(trip.vehicle_type) ?? 0) + trip.co2kg);
    }
    return Array.from(map.entries())
      .map(([type, kg]) => ({ vehicle: t(`vehicle.${type}`), kg: Math.round(kg), color: VEHICLE_COLORS[type] }))
      .sort((a, b) => b.kg - a.kg);
  }, [tripEmissions, t]);

  const byMonthData = useMemo(() => {
    const map = new Map<string, number>();
    for (const trip of tripEmissions) {
      const month = trip.month;
      map.set(month, (map.get(month) ?? 0) + trip.co2kg);
    }
    return Array.from(map.entries())
      .map(([month, kg]) => ({ month, kg: Math.round(kg) }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [tripEmissions]);

  const handleDownloadCsv = () => {
    const header = `${t('esg.csv.trip')},${t('esg.csv.plate')},${t('esg.csv.vehicle')},${t('esg.csv.km')},${t('esg.csv.kg')},${t('esg.csv.completed')}`;
    const rows = tripEmissions.map(
      (trip) =>
        `"${trip.route}","${trip.plate}","${t(`vehicle.${trip.vehicle_type}`)}",${trip.distance_km},${trip.co2kg},${trip.completed_at ? new Date(trip.completed_at).toISOString() : ''}`,
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'esg-emissions.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadChart = () => {
    const svg = document.querySelector('#esg-chart-by-vehicle svg');
    if (!svg) return;
    const svgString = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([svgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'esg-emissions-by-vehicle.svg';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loadState === 'loading') {
    return <p className="py-12 text-center text-sm text-slate-600 dark:text-slate-400">{t('common.loading')}</p>;
  }

  if (loadState === 'error') {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('common.connectionError')}</p>
        <button
          type="button"
          onClick={() => void loadTrips()}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium transition-colors hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  if (trips.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{t('esg.title')}</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('esg.subtitle')}</p>
        </div>
        <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {t('esg.empty')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{t('esg.title')}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('esg.subtitle')}</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label={t('esg.kpi.co2')} value={`${formatTonnes(totalCo2Kg)} ${t('esg.chart.unit')}`} />
        <KpiCard label={t('esg.kpi.km')} value={`${Math.round(totalKm).toLocaleString()} km`} />
        <KpiCard label={t('esg.kpi.intensity')} value={`${intensity.toFixed(2)} kg/km`} />
        <KpiCard label={t('esg.kpi.trips')} value={String(trips.length)} />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t('esg.chart.byVehicle')}</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {t('esg.download.csv')}
              </button>
              <button
                type="button"
                onClick={handleDownloadChart}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {t('esg.download.chart')}
              </button>
            </div>
          </div>
          <div id="esg-chart-by-vehicle" className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byVehicleData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                <XAxis dataKey="vehicle" tick={{ fontSize: 11 }} className="fill-slate-600 dark:fill-slate-400" />
                <YAxis tick={{ fontSize: 11 }} className="fill-slate-600 dark:fill-slate-400" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgb(15 23 42)',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                  formatter={(value: number) => [`${value} kg CO2e`, t('esg.chart.unit')]}
                />
                <Bar dataKey="kg" radius={[4, 4, 0, 0]}>
                  {byVehicleData.map((entry) => (
                    <Cell key={entry.vehicle} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-lg font-semibold">{t('esg.chart.byMonth')}</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={byMonthData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} className="fill-slate-600 dark:fill-slate-400" />
                <YAxis tick={{ fontSize: 11 }} className="fill-slate-600 dark:fill-slate-400" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgb(15 23 42)',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                  formatter={(value: number) => [`${value} kg CO2e`, t('esg.chart.unit')]}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="kg" stroke="#0284c7" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-lg font-semibold">{t('esg.methodology.title')}</h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{t('esg.methodology.text')}</p>
      </section>
    </div>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="animate-fade-in rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <p className="text-sm text-slate-600 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}
