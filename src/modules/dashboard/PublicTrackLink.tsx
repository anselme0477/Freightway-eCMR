import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { buildPublicTrackUrl } from '../public/publicRoutes';

type PublicTrackLinkProps = {
  referenceNumber: string;
};

export function PublicTrackLink({ referenceNumber }: PublicTrackLinkProps) {
  const { t, lang } = useI18n();
  const [copied, setCopied] = useState(false);
  const url = buildPublicTrackUrl(referenceNumber, lang);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = url;
    }
  };

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-ocean-200 px-4 py-2 text-sm font-semibold text-ocean-800 hover:bg-ocean-50 dark:border-ocean-800 dark:text-ocean-300 dark:hover:bg-ocean-950/40"
    >
      <Link2 className="h-4 w-4" aria-hidden="true" />
      {copied ? t('public.track.copied') : t('public.track.copyLink')}
    </button>
  );
}