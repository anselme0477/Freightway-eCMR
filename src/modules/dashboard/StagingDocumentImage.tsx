import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { isStagingDocumentRef, resolveDocumentUrl } from '../storage/documentUrl';

type StagingDocumentImageProps = {
  documentUrl: string;
  alt: string;
  className?: string;
};

export function StagingDocumentImage({ documentUrl, alt, className }: StagingDocumentImageProps) {
  const { t } = useI18n();
  const [src, setSrc] = useState<string | null>(isStagingDocumentRef(documentUrl) ? null : documentUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isStagingDocumentRef(documentUrl)) {
      setSrc(documentUrl);
      return;
    }
    let cancelled = false;
    void resolveDocumentUrl(documentUrl)
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [documentUrl]);

  if (failed) {
    return (
      <p className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500 dark:border-slate-700">
        {t('archive.document.expired')}
      </p>
    );
  }

  if (!src) {
    return (
      <p className="flex h-32 items-center justify-center rounded-xl border border-slate-200 text-sm text-slate-500 dark:border-slate-700">
        {t('common.loading')}
      </p>
    );
  }

  return <img src={src} alt={alt} className={className} />;
}