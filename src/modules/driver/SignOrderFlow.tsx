import { useState } from 'react';
import { Check } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { useEcmrStore } from '../ecmr/EcmrStore';
import { captureLocation } from '../ecmr/geo';
import { insertEcmrAuditLog } from '../ecmr/ecmrAudit';
import { queueAuditLog } from '../ecmr/auditQueue';
import { enqueueSignature } from '../ecmr/pendingSignatures';
import { saveEcmrSignature } from '../ecmr/ecmrRemote';
import { useDriverConnectivity } from './useDriverConnectivity';
import { EMPTY_FIELD_NOTE_DRAFT, buildFieldNote, type FieldNoteDraft } from '../ecmr/fieldNotes';
import { ROLE_LABEL_KEY, findSignature } from '../ecmr/signatures';
import { SIGNATURE_ROLES, type EcmrOrder, type SignatureRole, type SignatureStroke } from '../ecmr/types';
import { FieldNoteInput } from './FieldNoteInput';
import { GeoIndicator } from './GeoIndicator';
import { SignaturePad } from './SignaturePad';
import { TruckNavLauncher } from './TruckNavLauncher';

type SignOrderFlowProps = {
  order: EcmrOrder;
  role: SignatureRole;
};

export function SignOrderFlow({ order, role }: SignOrderFlowProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const { effectiveOffline, browserOnline } = useDriverConnectivity();
  const { addSignature } = useEcmrStore();
  const [queued, setQueued] = useState(false);
  const [strokes, setStrokes] = useState<SignatureStroke[]>([]);
  const [capturing, setCapturing] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [geoError, setGeoError] = useState(false);
  const [fieldNote, setFieldNote] = useState<FieldNoteDraft>(EMPTY_FIELD_NOTE_DRAFT);
  const roleName = t(ROLE_LABEL_KEY[role]);

  const confirm = async () => {
    setCapturing(true);
    setSaveError(false);
    setGeoError(false);
    const capturedAt = new Date().toISOString();
    const geo = await captureLocation();
    const location = geo.ok ? geo.stamp : null;
    const signedAt = capturedAt;
    const signature = { role, strokes, signedAt };
    const note = buildFieldNote(role, fieldNote, signedAt);
    try {
      if (effectiveOffline) {
        if (!tenant) throw new Error('tenant');
        enqueueSignature(tenant.id, order, signature, location);
        addSignature(order.id, signature, location, note);
        setQueued(true);
        if (!geo.ok) setGeoError(true);
        return;
      }
      await saveEcmrSignature(order.id, signature, location);
      addSignature(order.id, signature, location, note);
      const auditBase = tenant
        ? {
            tenantId: tenant.id,
            ecmrId: order.id,
            referenceNumber: order.referenceNumber,
            event: 'signature' as const,
            role,
            latitude: geo.ok ? geo.stamp.lat : null,
            longitude: geo.ok ? geo.stamp.lng : null,
            accuracyM: geo.ok ? geo.accuracyM : null,
            capturedAt,
          }
        : null;
      if (auditBase) {
        await insertEcmrAuditLog(auditBase).catch(() => {
          queueAuditLog(auditBase);
        });
      }
      if (!geo.ok) setGeoError(true);
    } catch {
      if (tenant && !browserOnline) {
        enqueueSignature(tenant.id, order, signature, location);
        addSignature(order.id, signature, location, note);
        setQueued(true);
      } else {
        setSaveError(true);
      }
      if (!geo.ok) setGeoError(true);
    } finally {
      setCapturing(false);
    }
  };

  return (
    <section className="space-y-5">
      <ol className="grid grid-cols-3 gap-2" aria-label={t('sign.progress', { n: String(order.signatures.length) })}>
        {SIGNATURE_ROLES.map((step) => {
          const signed = findSignature(order, step) !== undefined;
          const current = step === role;
          return (
            <li
              key={step}
              aria-current={current ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${
                current
                  ? 'border-ocean-600 bg-ocean-50 text-ocean-900 dark:border-ocean-500 dark:bg-ocean-500/10 dark:text-ocean-200'
                  : signed
                    ? 'border-success-600 bg-success-50 text-success-800 dark:border-success-500 dark:bg-success-500/10 dark:text-success-500'
                    : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'
              }`}
            >
              {signed && <Check className="h-4 w-4 flex-shrink-0" aria-hidden="true" />}
              <span className="truncate">{t(ROLE_LABEL_KEY[step])}</span>
            </li>
          );
        })}
      </ol>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="min-w-0">
          <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{order.referenceNumber}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('sign.step.prompt', { role: roleName })}</p>
        </div>

        <SignaturePad key={role} onChange={setStrokes} />

        <FieldNoteInput draft={fieldNote} onChange={setFieldNote} />

        <button
          type="button"
          disabled={strokes.length === 0 || capturing}
          onClick={() => void confirm()}
          className="w-full rounded-lg bg-ocean-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:focus:ring-offset-slate-900 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
        >
          {t('sign.pad.confirm')}
        </button>
        {queued && (
          <p role="status" className="text-sm font-medium text-amber-800 dark:text-amber-400">
            {t('driver.sign.queuedOffline')}
          </p>
        )}
        {saveError && (
          <p role="alert" className="text-sm font-medium text-danger-700 dark:text-danger-300">
            {t('common.connectionError')}
          </p>
        )}
        {geoError && (
          <p role="alert" className="text-sm font-medium text-amber-700 dark:text-amber-500">
            {t('driver.gps.unavailable')}
          </p>
        )}
        <GeoIndicator location={order.locationStamp} pending={capturing} />

        {order.locationStamp && (
          <TruckNavLauncher
            destination={order.locationStamp}
            label={t('nav.destination.label', { ref: order.referenceNumber })}
          />
        )}
      </div>
    </section>
  );
}
