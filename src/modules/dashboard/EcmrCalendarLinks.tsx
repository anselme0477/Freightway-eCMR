import { useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { isFeatureAllowed } from '../../lib/planFeatures';
import { buildGoogleCalendarTemplateUrl, parseDateFromPlaceText } from '../integrations/googleCalendar';
import { fetchTenantIntegrationSettings } from '../integrations/tenantIntegrations';
import type { EcmrOrder } from '../ecmr/types';

type EcmrCalendarLinksProps = {
  order: EcmrOrder;
};

export function EcmrCalendarLinks({ order }: EcmrCalendarLinksProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const plan = tenant?.plan ?? 'plus';
  const [enabled, setEnabled] = useState(false);
  const [minutes, setMinutes] = useState(120);

  useEffect(() => {
    void fetchTenantIntegrationSettings().then((s) => {
      setEnabled(s.calendarEnabled);
      setMinutes(s.defaultEventMinutes);
    });
  }, []);

  if (!enabled || !isFeatureAllowed(plan, 'feature.googleCalendar')) return null;

  const loadingFallback = new Date(Date.now() + 24 * 60 * 60 * 1000);
  loadingFallback.setHours(8, 0, 0, 0);
  const deliveryFallback = new Date(loadingFallback.getTime() + minutes * 60 * 1000);

  const loadingStart = parseDateFromPlaceText(order.legalData.box4PlaceAndDateTakingOver, loadingFallback);
  const loadingEnd = new Date(loadingStart.getTime() + minutes * 60 * 1000);
  const deliveryStart = parseDateFromPlaceText(order.legalData.box3PlaceOfDelivery, deliveryFallback);
  const deliveryEnd = new Date(deliveryStart.getTime() + minutes * 60 * 1000);

  const ref = order.officialCmrNumber ?? order.referenceNumber;
  const loadingUrl = buildGoogleCalendarTemplateUrl({
    title: t('calendar.event.loadingTitle', { ref }),
    location: order.legalData.box4PlaceAndDateTakingOver || order.legalData.box1Sender.address,
    details: order.cargoDetails,
    start: loadingStart,
    end: loadingEnd,
  });
  const deliveryUrl = buildGoogleCalendarTemplateUrl({
    title: t('calendar.event.deliveryTitle', { ref }),
    location: order.legalData.box3PlaceOfDelivery || order.legalData.box2Consignee.address,
    details: order.cargoDetails,
    start: deliveryStart,
    end: deliveryEnd,
  });

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('calendar.links.title')}</p>
      <a
        href={loadingUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
      >
        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
        {t('calendar.links.loading')}
      </a>
      <a
        href={deliveryUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
      >
        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
        {t('calendar.links.delivery')}
      </a>
    </div>
  );
}