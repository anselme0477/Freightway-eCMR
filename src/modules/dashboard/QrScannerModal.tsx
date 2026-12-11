import { useEffect, useRef, useState, type FormEvent } from 'react';
import jsQR from 'jsqr';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { parseEcmrQrScan, type EcmrQrScan } from '../ecmr/ecmrQr';

type QrScannerModalProps = {
  onDetect: (scan: EcmrQrScan) => void;
  onClose: () => void;
};

export function QrScannerModal({ onDetect, onClose }: QrScannerModalProps) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDetectRef = useRef(onDetect);
  const [cameraError, setCameraError] = useState(false);
  const [manualReference, setManualReference] = useState('');

  useEffect(() => {
    onDetectRef.current = onDetect;
  }, [onDetect]);

  useEffect(() => {
    const video = videoRef.current;
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!video || !ctx) return;

    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;

    const scanFrame = () => {
      if (stopped) return;
      if (video.readyState >= video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
        const { videoWidth: width, videoHeight: height } = video;
        ctx.canvas.width = width;
        ctx.canvas.height = height;
        ctx.drawImage(video, 0, 0, width, height);
        const image = ctx.getImageData(0, 0, width, height);
        const code = jsQR(image.data, width, height, { inversionAttempts: 'dontInvert' });
        const parsed = code ? parseEcmrQrScan(code.data) : null;
        if (parsed) {
          stopped = true;
          onDetectRef.current(parsed);
          return;
        }
      }
      frame = requestAnimationFrame(scanFrame);
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then((mediaStream) => {
        if (stopped) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = mediaStream;
        video.srcObject = mediaStream;
        return video.play().then(() => {
          frame = requestAnimationFrame(scanFrame);
        });
      })
      .catch(() => {
        if (!stopped) setCameraError(true);
      });

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const submitManual = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = manualReference.trim();
    const parsed = parseEcmrQrScan(trimmed);
    if (parsed) onDetect(parsed);
    else if (trimmed) onDetect({ kind: 'reference', value: trimmed.toUpperCase() });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('dash.scan.title')}
        className="animate-fade-in relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-2xl"
      >
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{t('dash.scan.title')}</p>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t('dash.scan.hint')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-4 p-5">
          <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-900">
            <video ref={videoRef} muted playsInline className="h-full w-full object-cover" aria-hidden="true" />
            {!cameraError && (
              <span className="pointer-events-none absolute inset-8 rounded-lg border-2 border-ocean-400" aria-hidden="true" />
            )}
            {cameraError && (
              <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm font-medium text-white">
                {t('dash.scan.denied')}
              </p>
            )}
          </div>

          <form onSubmit={submitManual} className="space-y-2">
            <label htmlFor="manual-ecmr-reference" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('dash.scan.manual')}
            </label>
            <div className="flex gap-2">
              <input
                id="manual-ecmr-reference"
                value={manualReference}
                onChange={(event) => setManualReference(event.target.value)}
                autoComplete="off"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={manualReference.trim().length === 0}
                className="rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:focus:ring-offset-slate-900 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
              >
                {t('dash.scan.manualSubmit')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
