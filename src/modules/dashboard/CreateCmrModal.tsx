import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { canUseDispatch } from '../../lib/appRoles';
import { useTenant } from '../../lib/useTenant';
import { createEcmrOrder } from '../ecmr/createOrder';
import {
  emptyLegalData,
  syncLegalFromLegacyOrder,
  type CmrLegalData,
  type CmrParty,
} from '../ecmr/cmrLegal';
import { normalizePlate } from '../ecmr/format';
import { assertCanCreateEcmr } from '../billing/ecmrUsageGate';
import {
  insertEcmr,
  isRemoteEcmrId,
  mergeRowIntoOrder,
  toEcmrInsert,
  updateEcmrDraft,
} from '../ecmr/ecmrRemote';
import { fetchPartyAddresses, savePartyAddress, type PartyRole } from '../ecmr/partyAddressBook';
import { ECMR_STATUSES, type EcmrOrder, type EcmrStatus } from '../ecmr/types';
import { STATUS_LABEL_KEY } from '../ecmr/status';
import { OrderPdfImport } from './OrderPdfImport';
import type { TransportOrderDraft } from '../import/parseTransportOrder';

type CreateCmrModalProps = {
  editOrder: EcmrOrder | null;
  onClose: () => void;
  onSaved: (order: EcmrOrder, meta?: { replacedLocalId?: string }) => void;
};

const inputClass =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900';
const labelClass = 'text-xs font-semibold uppercase tracking-wide text-slate-500';

export function CreateCmrModal({ editOrder, onClose, onSaved }: CreateCmrModalProps) {
  const { t } = useI18n();
  const { tenant, role } = useTenant();
  const [referenceNumber, setReferenceNumber] = useState('');
  const [truckPlate, setTruckPlate] = useState('');
  const [trailerPlate, setTrailerPlate] = useState('');
  const [driverName, setDriverName] = useState('');
  const [cargoDetails, setCargoDetails] = useState('');
  const [status, setStatus] = useState<EcmrStatus>('Draft');
  const [legal, setLegal] = useState<CmrLegalData>(() => emptyLegalData());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addresses, setAddresses] = useState<Record<PartyRole, { id: string; label: string; party: CmrParty }[]>>({
    sender: [],
    consignee: [],
    carrier: [],
  });

  const canEdit = canUseDispatch(role);
  const isEdit = editOrder !== null;

  useEffect(() => {
    if (!editOrder) {
      setReferenceNumber('');
      setTruckPlate('');
      setTrailerPlate('');
      setDriverName('');
      setCargoDetails('');
      setStatus('Draft');
      setLegal(emptyLegalData());
      return;
    }
    setReferenceNumber(editOrder.referenceNumber);
    setTruckPlate(editOrder.truckLicensePlate);
    setTrailerPlate(editOrder.trailerLicensePlate);
    setDriverName(editOrder.driverName);
    setCargoDetails(editOrder.cargoDetails);
    setStatus(editOrder.status);
    setLegal(editOrder.legalData);
  }, [editOrder]);

  useEffect(() => {
    if (!tenant) return;
    void Promise.all([
      fetchPartyAddresses(tenant.id, 'sender'),
      fetchPartyAddresses(tenant.id, 'consignee'),
      fetchPartyAddresses(tenant.id, 'carrier'),
    ])
      .then(([sender, consignee, carrier]) => {
        setAddresses({
          sender: sender.map((e) => ({ id: e.id, label: e.label, party: e.party })),
          consignee: consignee.map((e) => ({ id: e.id, label: e.label, party: e.party })),
          carrier: carrier.map((e) => ({ id: e.id, label: e.label, party: e.party })),
        });
      })
      .catch(() => undefined);
  }, [tenant]);

  const setParty = (key: 'box1Sender' | 'box2Consignee' | 'box16Carrier', party: CmrParty) => {
    setLegal((current) => ({ ...current, [key]: party }));
  };

  const applyAddress = (key: 'box1Sender' | 'box2Consignee' | 'box16Carrier', roleKey: PartyRole, id: string) => {
    const hit = addresses[roleKey].find((entry) => entry.id === id);
    if (hit) setParty(key, hit.party);
  };

  const applyImportDraft = (draft: TransportOrderDraft) => {
    if (draft.referenceNumber) setReferenceNumber(draft.referenceNumber);
    if (draft.truckLicensePlate) setTruckPlate(draft.truckLicensePlate);
    if (draft.trailerLicensePlate) setTrailerPlate(draft.trailerLicensePlate);
    if (draft.driverName) setDriverName(draft.driverName);
    if (draft.cargoDetails) setCargoDetails(draft.cargoDetails);
    setLegal((current) => ({
      ...current,
      ...draft.legalPatch,
      box1Sender: draft.legalPatch.box1Sender
        ? { ...current.box1Sender, ...draft.legalPatch.box1Sender }
        : current.box1Sender,
      box2Consignee: draft.legalPatch.box2Consignee
        ? { ...current.box2Consignee, ...draft.legalPatch.box2Consignee }
        : current.box2Consignee,
      box16Carrier: draft.legalPatch.box16Carrier
        ? { ...current.box16Carrier, ...draft.legalPatch.box16Carrier }
        : current.box16Carrier,
      adr: draft.legalPatch.adr ? { ...current.adr, ...draft.legalPatch.adr } : current.adr,
    }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!tenant || !canEdit) return;
    if (!referenceNumber.trim() || !truckPlate.trim()) {
      setError(t('cmr.form.requiredFields'));
      return;
    }
    setBusy(true);
    setError(null);
    const syncedLegal = syncLegalFromLegacyOrder(legal, cargoDetails.trim(), driverName.trim());
    try {
      const draftFields = {
        referenceNumber: referenceNumber.trim(),
        truckLicensePlate: normalizePlate(truckPlate),
        trailerLicensePlate: normalizePlate(trailerPlate),
        driverName: driverName.trim(),
        cargoDetails: cargoDetails.trim(),
        status,
        legalData: syncedLegal,
      };

      if (isEdit && editOrder && isRemoteEcmrId(editOrder.id)) {
        const row = await updateEcmrDraft(editOrder.id, draftFields);
        onSaved(mergeRowIntoOrder(row, editOrder));
      } else {
        const order = createEcmrOrder(
          {
            ...draftFields,
            documentUrls: editOrder?.documentUrls ?? [],
          },
          editOrder?.locationStamp ?? null,
          null,
        );
        await assertCanCreateEcmr();
        const documentUrl = editOrder?.documentUrls?.[0] ?? null;
        const row = await insertEcmr(toEcmrInsert(tenant.id, order, documentUrl));
        const saved = mergeRowIntoOrder(row, editOrder ?? order);
        if (editOrder && !isRemoteEcmrId(editOrder.id)) {
          onSaved(saved, { replacedLocalId: editOrder.id });
        } else {
          onSaved(saved);
        }
      }
      onClose();
    } catch (cause) {
      const detail =
        typeof cause === 'object' && cause !== null && 'message' in cause && typeof cause.message === 'string'
          ? cause.message
          : null;
      setError(detail ?? t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
      <button type="button" aria-label={t('common.close')} className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl dark:bg-slate-900 sm:rounded-2xl"
      >
        <header className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {isEdit ? t('cmr.form.editTitle') : t('cmr.form.createTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t('cmr.form.subtitle')}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-md border p-2" aria-label={t('common.close')}>
            <X className="h-4 w-4" />
          </button>
        </header>

        <form className="space-y-6" onSubmit={(e) => void submit(e)}>
          {!isEdit && <OrderPdfImport onDraft={applyImportDraft} />}

          <Section title={t('cmr.form.sectionTransport')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('cmr.form.clientRef')} value={legal.clientReference} onChange={(v) => setLegal({ ...legal, clientReference: v })} />
              <Field label={t('cmr.form.reference')} value={referenceNumber} onChange={setReferenceNumber} required />
              <Field label={t('dash.drawer.truck')} value={truckPlate} onChange={setTruckPlate} required />
              <Field label={t('dash.drawer.trailer')} value={trailerPlate} onChange={setTrailerPlate} />
              <Field label={t('dash.drawer.driver')} value={driverName} onChange={setDriverName} />
              <label className={labelClass}>
                {t('driver.form.status')}
                <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as EcmrStatus)}>
                  {ECMR_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {t(STATUS_LABEL_KEY[s])}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </Section>

          <PartySection
            title={t('cmr.form.box1')}
            party={legal.box1Sender}
            onChange={(p) => setParty('box1Sender', p)}
            addresses={addresses.sender}
            onPick={(id) => applyAddress('box1Sender', 'sender', id)}
            onSave={tenant ? () => void savePartyAddress(tenant.id, 'sender', legal.box1Sender.name, legal.box1Sender) : undefined}
            saveLabel={t('cmr.form.saveAddress')}
          />
          <PartySection
            title={t('cmr.form.box2')}
            party={legal.box2Consignee}
            onChange={(p) => setParty('box2Consignee', p)}
            addresses={addresses.consignee}
            onPick={(id) => applyAddress('box2Consignee', 'consignee', id)}
            onSave={tenant ? () => void savePartyAddress(tenant.id, 'consignee', legal.box2Consignee.name, legal.box2Consignee) : undefined}
            saveLabel={t('cmr.form.saveAddress')}
          />
          <PartySection
            title={t('cmr.form.box16')}
            party={legal.box16Carrier}
            onChange={(p) => setParty('box16Carrier', p)}
            addresses={addresses.carrier}
            onPick={(id) => applyAddress('box16Carrier', 'carrier', id)}
            onSave={tenant ? () => void savePartyAddress(tenant.id, 'carrier', legal.box16Carrier.name, legal.box16Carrier) : undefined}
            saveLabel={t('cmr.form.saveAddress')}
            showLicense
          />

          <Section title={t('cmr.form.sectionPlaces')}>
            <div className="grid gap-3">
              <Field label={t('cmr.form.box3')} value={legal.box3PlaceOfDelivery} onChange={(v) => setLegal({ ...legal, box3PlaceOfDelivery: v })} />
              <Field label={t('cmr.form.box4')} value={legal.box4PlaceAndDateTakingOver} onChange={(v) => setLegal({ ...legal, box4PlaceAndDateTakingOver: v })} />
              <Field
                label={t('cmr.form.routeDistanceKm')}
                value={legal.routeDistanceKm}
                onChange={(v) => setLegal({ ...legal, routeDistanceKm: v })}
              />
              <p className="text-xs text-slate-500">{t('cmr.form.routeDistanceKmHint')}</p>
              <Field label={t('cmr.form.box21')} value={legal.box21EstablishedIn} onChange={(v) => setLegal({ ...legal, box21EstablishedIn: v })} />
              <Field label={t('cmr.form.box5')} value={legal.box5AttachedDocuments} onChange={(v) => setLegal({ ...legal, box5AttachedDocuments: v })} />
            </div>
          </Section>

          <Section title={t('cmr.form.sectionCargo')}>
            <CargoFieldsSection legal={legal} setLegal={setLegal} cargoDetails={cargoDetails} setCargoDetails={setCargoDetails} t={t} />
          </Section>

          <Section title={t('cmr.form.sectionInstructions')}>
            <CardList legal={legal} setLegal={setLegal} t={t} />
          </Section>

          <Section title={t('cmr.form.sectionPallets')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('cmr.form.palletsLoaded')} value={legal.europalletsLoaded} onChange={(v) => setLegal({ ...legal, europalletsLoaded: v })} />
              <Field label={t('cmr.form.palletsUnloaded')} value={legal.europalletsUnloaded} onChange={(v) => setLegal({ ...legal, europalletsUnloaded: v })} />
              <Field label={t('cmr.form.palletsExchanged')} value={legal.europalletsExchanged} onChange={(v) => setLegal({ ...legal, europalletsExchanged: v })} />
              <Field label={t('cmr.form.palletsBalance')} value={legal.europalletsOpenBalance} onChange={(v) => setLegal({ ...legal, europalletsOpenBalance: v })} />
            </div>
          </Section>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy || !canEdit}
              className="flex-1 rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {isEdit ? t('common.save') : t('cmr.form.create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
      {children}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
}) {
  return (
    <label className={labelClass}>
      {label}
      <input required={required} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function PartySection({
  title,
  party,
  onChange,
  addresses,
  onPick,
  onSave,
  saveLabel,
  showLicense,
}: {
  title: string;
  party: CmrParty;
  onChange: (p: CmrParty) => void;
  addresses: { id: string; label: string; party: CmrParty }[];
  onPick: (id: string) => void;
  onSave?: () => void;
  saveLabel: string;
  showLicense?: boolean;
}) {
  return (
    <Section title={title}>
      {addresses.length > 0 && (
        <label className={`${labelClass} mb-2 block`}>
          Address book
          <select className={inputClass} defaultValue="" onChange={(e) => e.target.value && onPick(e.target.value)}>
            <option value="">—</option>
            {addresses.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" value={party.name} onChange={(v) => onChange({ ...party, name: v })} />
        <Field label="VAT / EORI" value={party.vatEori} onChange={(v) => onChange({ ...party, vatEori: v })} />
        <div className="sm:col-span-2">
          <Field label="Address" value={party.address} onChange={(v) => onChange({ ...party, address: v })} />
        </div>
        <Field label="Country" value={party.country} onChange={(v) => onChange({ ...party, country: v })} />
        {showLicense && <Field label="License / permit" value={party.licensePermit} onChange={(v) => onChange({ ...party, licensePermit: v })} />}
      </div>
      {onSave && (
        <button type="button" onClick={onSave} className="mt-2 text-sm font-medium text-ocean-700 hover:underline">
          {saveLabel}
        </button>
      )}
    </Section>
  );
}

function CargoFieldsSection({
  legal,
  setLegal,
  cargoDetails,
  setCargoDetails,
  t,
}: {
  legal: CmrLegalData;
  setLegal: (v: CmrLegalData) => void;
  cargoDetails: string;
  setCargoDetails: (v: string) => void;
  t: (key: import('../../i18n/I18nProvider').TranslationKey) => string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label={t('dash.drawer.cargo')} value={cargoDetails} onChange={setCargoDetails} />
      </div>
      <Field label={t('cmr.form.box6')} value={legal.box6SpecialMarks} onChange={(v) => setLegal({ ...legal, box6SpecialMarks: v })} />
      <Field label={t('cmr.form.box7')} value={legal.box7PackageCount} onChange={(v) => setLegal({ ...legal, box7PackageCount: v })} />
      <Field label={t('cmr.form.box8')} value={legal.box8PackingMethod} onChange={(v) => setLegal({ ...legal, box8PackingMethod: v })} />
      <Field label={t('cmr.form.box9')} value={legal.box9NatureOfGoods} onChange={(v) => setLegal({ ...legal, box9NatureOfGoods: v })} />
      <Field label={t('cmr.form.box10')} value={legal.box10HsCode} onChange={(v) => setLegal({ ...legal, box10HsCode: v })} />
      <Field label={t('cmr.form.box11')} value={legal.box11GrossWeightKg} onChange={(v) => setLegal({ ...legal, box11GrossWeightKg: v })} />
      <Field label={t('cmr.form.box12')} value={legal.box12VolumeM3} onChange={(v) => setLegal({ ...legal, box12VolumeM3: v })} />
      <label className={`${labelClass} sm:col-span-2 flex items-center gap-2`}>
        <input
          type="checkbox"
          checked={legal.adr.enabled}
          onChange={(e) => setLegal({ ...legal, adr: { ...legal.adr, enabled: e.target.checked } })}
        />
        {t('cmr.form.adrEnable')}
      </label>
      {legal.adr.enabled && (
        <>
          <Field label="UN" value={legal.adr.unNumber} onChange={(v) => setLegal({ ...legal, adr: { ...legal.adr, unNumber: v } })} />
          <Field label="Class" value={legal.adr.adrClass} onChange={(v) => setLegal({ ...legal, adr: { ...legal.adr, adrClass: v } })} />
          <Field label="PG" value={legal.adr.packingGroup} onChange={(v) => setLegal({ ...legal, adr: { ...legal.adr, packingGroup: v } })} />
          <Field label="Tunnel" value={legal.adr.tunnelRestrictionCode} onChange={(v) => setLegal({ ...legal, adr: { ...legal.adr, tunnelRestrictionCode: v } })} />
        </>
      )}
    </div>
  );
}

function CardList({
  legal,
  setLegal,
  t,
}: {
  legal: CmrLegalData;
  setLegal: (v: CmrLegalData) => void;
  t: (key: import('../../i18n/I18nProvider').TranslationKey) => string;
}) {
  return (
    <div className="grid gap-3">
      <Field label={t('cmr.form.box13')} value={legal.box13SenderInstructions} onChange={(v) => setLegal({ ...legal, box13SenderInstructions: v })} />
      <label className={labelClass}>
        {t('cmr.form.box14')}
        <select
          className={inputClass}
          value={legal.box14CarriagePayment}
          onChange={(e) =>
            setLegal({
              ...legal,
              box14CarriagePayment: e.target.value as CmrLegalData['box14CarriagePayment'],
            })
          }
        >
          <option value="">—</option>
          <option value="carriage_paid">{t('cmr.form.carriagePaid')}</option>
          <option value="carriage_forward">{t('cmr.form.carriageForward')}</option>
        </select>
      </label>
      <Field label={t('cmr.form.box15')} value={legal.box15CashOnDelivery} onChange={(v) => setLegal({ ...legal, box15CashOnDelivery: v })} />
      <Field label={t('cmr.form.box17')} value={legal.box17SuccessiveCarriers} onChange={(v) => setLegal({ ...legal, box17SuccessiveCarriers: v })} />
      <Field label={t('cmr.form.box18')} value={legal.box18CarrierReservations} onChange={(v) => setLegal({ ...legal, box18CarrierReservations: v })} />
      <Field label={t('cmr.form.box19')} value={legal.box19SpecialAgreements} onChange={(v) => setLegal({ ...legal, box19SpecialAgreements: v })} />
      <label className={`${labelClass} flex items-center gap-2`}>
        <input
          type="checkbox"
          checked={legal.box20ConventionClause}
          onChange={(e) => setLegal({ ...legal, box20ConventionClause: e.target.checked })}
        />
        {t('cmr.form.box20')}
      </label>
    </div>
  );
}