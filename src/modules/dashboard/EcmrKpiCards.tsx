import { useMemo } from 'react';
import { useI18n, type TranslationKey } from '../../i18n/I18nProvider';
import type { EcmrOrder } from '../ecmr/types';
import { computeEcmrKpis } from './ecmrKpis';

type KpiCard = {
  key: TranslationKey;
  value: number;
  alert?: boolean;
};

export function EcmrKpiCards({ orders }: { orders: EcmrOrder[] }) {
  const { t } = useI18n();
  const kpis = useMemo(() => computeEcmrKpis(orders, new Date()), [orders]);

  const cards: KpiCard[] = [
    { key: 'kpi.today', value: kpis.totalToday },
    { key: 'kpi.inTransit', value: kpis.inTransit },
    { key: 'kpi.completed', value: kpis.completedSigned },
    { key: 'kpi.issues', value: kpis.issues, alert: kpis.issues > 0 },
  ];

  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => (
        <li
          key={card.key}
          className={`rounded-xl border p-4 shadow-sm ${
            card.alert
              ? 'border-danger-300 bg-danger-50 dark:border-danger-700 dark:bg-danger-500/10'
              : 'border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90'
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">{t(card.key)}</p>
          <p
            className={`mt-2 text-3xl font-semibold tabular-nums leading-none ${
              card.alert ? 'text-danger-700 dark:text-danger-300' : 'text-slate-900 dark:text-white'
            }`}
          >
            {card.value}
          </p>
        </li>
      ))}
    </ul>
  );
}
