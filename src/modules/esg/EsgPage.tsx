import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useRouter } from '../../lib/router';
import { fetchEcmrs } from '../ecmr/ecmrRemote';
import type { VehicleType } from '../trips/types';
import {
  countEcmrsByStatus,
  ecmrRowToEsg,
  ecmrRowToEsgPreview,
  filterEsgByYear,
  type EsgEcmrRow,
} from './esgFromEcmr';
import { formatTonnes } from '../../lib/emissions';

type LoadState = 'loading' | 'ready' | 'error';

const VEHICLE_COLORS: Record<VehicleType, string> = {
  artic_diesel: '#0284c7',
  rigid_diesel: '#059669',
  artic_hybrid: '#f59e0b',
  rigid_electric: '#34d399',
};

const YEAR_OPTIONS = () => {
  const y = new Date().getFullYear();
  return [y, y - 1, y - 2];
};

export function EsgPage() {
  const { t } = useI18n();
  const { navigate } = useRouter();
  const [rows, setRows] = useState<EsgEcmrRow[]>([]);
  const [previewRows, setPreviewRows] = useState<EsgEcmrRow[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [totalEcmrs, setTotalEcmrs] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [year, setYear] = useState(() => new Date().getFullYear());

  const load = useCallback(async () => {
    try {
      const data = await fetchEcmrs();
      setTotalEcmrs(data.length);
      setStatusCounts(countEcmrsByStatus(data));
      setRows(data.map(ecmrRowToEsg).filter((r): r is EsgEcmrRow => r !== null));
      setPreviewRows(data.map(ecmrRowToEsgPreview).filter((r): r is EsgEcmrRow => r !== null));
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const yearRows = useMemo(() => filterEsgByYear(rows, year), [rows, year]);
  const previewYearRows = useMemo(() => filterEsgByYear(previewRows, year), [previewRows, year]);
  const usingPreview = yearRows.length === 0 && previewYearRows.length > 0;
  const chartRows = usingPreview ? previewYearRows : yearRows;

  const totalCo2Kg = chartRows.reduce((sum, row) => sum + row.co2kg, 0);
  const totalKm = chartRows.reduce((sum, row) => sum + row.distanceKm, 0);
  const estimatedKmCount = chartRows.filter((r) => r.distanceEstimated).length;
  const intensity = totalKm > 0 ? totalCo2Kg / totalKm : 0;
  const totalWeightT = chartRows.reduce((sum, row) => sum + (row.grossWeightKg ?? 0), 0) / 1000;
  const intensityPerTkm = totalKm > 0 && totalWeightT > 0 ? totalCo2Kg / (totalKm * totalWeightT) : null;

  const byVehicleData = useMemo(() => {
    const map = new Map<VehicleType, number>();
    for (const row of chartRows) {
      map.set(row.vehicleType, (map.get(row.vehicleType) ?? 0) + row.co2kg);
    }
    return Array.from(map.entries())
      .map(([type, kg]) => ({ vehicle: t(`vehicle.${type}`), kg: Math.round(kg), color: VEHICLE_COLORS[type] }))
      .sort((a, b) => b.kg - a.kg);
  }, [chartRows, t]);

  const byMonthData = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of chartRows) {
      map.set(row.month, (map.get(row.month) ?? 0) + row.co2kg);
    }
    return Array.from(map.entries())
      .map(([month, kg]) => ({ month, kg: Math.round(kg) }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [chartRows]);

  const handleDownloadCsv = () => {
    const header = `${t('esg.csv.reference')},${t('esg.csv.trip')},${t('esg.csv.plate')},${t('esg.csv.vehicle')},${t('esg.csv.km')},${t('esg.csv.kmEstimated')},${t('esg.csv.kg')},${t('esg.csv.completed')}`;
    const lines = chartRows.map(
      (row) =>
        `"${row.reference}","${row.route}","${row.plate}","${t(`vehicle.${row.vehicleType}`)}",${row.distanceKm},${row.distanceEstimated ? 'yes' : 'no'},${row.co2kg},${row.completedAt}`,
    );
    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `freightway-carbon-${year}${usingPreview ? '-preview' : ''}.csv`;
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
    link.download = `freightway-carbon-by-vehicle-${year}.svg`;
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
          onClick={() => void load()}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium transition-colors hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  const statusSummary = Object.entries(statusCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([status, count]) => `${status}: ${count}`)
    .join(' · ');

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{t('esg.title')}</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('esg.subtitle')}</p>
        </div>
        <label className="text-sm">
          <span className="mr-2 font-medium text-slate-700 dark:text-slate-300">{t('esg.reportingYear')}</span>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
          >
            {YEAR_OPTIONS().map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      {chartRows.length === 0 ? (
        <EsgEmptyPanel
          totalEcmrs={totalEcmrs}
          statusSummary={statusSummary}
          onDashboard={() => navigate('dashboard')}
          t={t}
        />
      ) : (
        <>
          {usingPreview && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
              {t('esg.previewBanner')}
            </p>
          )}

          {estimatedKmCount > 0 && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
              {t('esg.estimatedKmNotice', { count: estimatedKmCount })}
            </p>
          )}

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label={t('esg.kpi.co2')} value={`${formatTonnes(totalCo2Kg)} ${t('esg.chart.unit')}`} />
            <KpiCard label={t('esg.kpi.km')} value={`${Math.round(totalKm).toLocaleString()} km`} />
            <KpiCard label={t('esg.kpi.intensity')} value={`${intensity.toFixed(2)} kg CO2e/km`} />
            <KpiCard
              label={usingPreview ? t('esg.kpi.tripsPreview') : t('esg.kpi.trips')}
              value={String(chartRows.length)}
            />
          </section>

          {intensityPerTkm !== null && (
            <p className="text-xs text-slate-500">{t('esg.intensityTkm', { value: intensityPerTkm.toFixed(3) })}</p>
          )}

          {chartRows.length > 0 && (
            <section className="grid gap-6 lg:grid-cols-2">
              <ChartSection
                byVehicleData={byVehicleData}
                byMonthData={byMonthData}
                onCsv={handleDownloadCsv}
                onChartSvg={handleDownloadChart}
                t={t}
              />
            </section>
          )}
        </>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-lg font-semibold">{t('esg.methodology.title')}</h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{t('esg.methodology.text')}</p>
      </section>
    </div>
  );
}

function EsgEmptyPanel({
  totalEcmrs,
  statusSummary,
  onDashboard,
  t,
}: {
  totalEcmrs: number;
  statusSummary: string;
  onDashboard: () => void;
  t: ReturnType<typeof useI18n>['t'];
}) {
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-sm text-slate-600 dark:text-slate-400">{t('esg.empty')}</p>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600 dark:text-slate-400">
        <li>{t('esg.howTo.step1')}</li>
        <li>{t('esg.howTo.step2')}</li>
        <li>{t('esg.howTo.step3')}</li>
      </ol>
      {totalEcmrs > 0 ? (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {t('esg.emptyStatuses', { n: totalEcmrs, breakdown: statusSummary || '—' })}
        </p>
      ) : (
        <p className="text-xs text-slate-500">{t('esg.emptyNoEcmrs')}</p>
      )}
      <button
        type="button"
        onClick={onDashboard}
        className="rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700"
      >
        {t('esg.emptyCta')}
      </button>
    </div>
  );
}

function ChartSection({
  byVehicleData,
  byMonthData,
  onCsv,
  onChartSvg,
  t,
}: {
  byVehicleData: { vehicle: string; kg: number; color: string }[];
  byMonthData: { month: string; kg: number }[];
  onCsv: () => void;
  onChartSvg: () => void;
  t: ReturnType<typeof useI18n>['t'];
}) {
  return (
    <>
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('esg.chart.byVehicle')}</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t('esg.download.csv')}
            </button>
            <button
              type="button"
              onClick={onChartSvg}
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
                formatter={(value: number) => [`${value} kg CO2e`, '']}
              />
              <Bar dataKey="kg" radius={[4, 4, 0, 0]}>
                {byVehicleData.map((entry) => (
                  <Cell key={entry.vehicle} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-slate-500">{t('esg.chart.kgHint')}</p>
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
                formatter={(value: number) => [`${value} kg CO2e`, '']}
              />
              <Line type="monotone" dataKey="kg" stroke="#0284c7" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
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