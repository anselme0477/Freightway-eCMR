import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { buildReportUrl } from './types';

export function useQrCode() {
  const { lang } = useI18n();
  const { tenant } = useTenant();
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  const reportUrl = tenant?.slug ? buildReportUrl(tenant.slug, lang) : null;

  const generate = useCallback(async () => {
    if (!reportUrl) {
      setDataUrl(null);
      return;
    }
    try {
      const url = await QRCode.toDataURL(reportUrl, {
        width: 240,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setDataUrl(url);
    } catch {
      setDataUrl(null);
    }
  }, [reportUrl]);

  useEffect(() => {
    void generate();
  }, [generate]);

  return { dataUrl, reportUrl };
}
