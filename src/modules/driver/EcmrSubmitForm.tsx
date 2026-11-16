import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { ECMR_STATUSES, type EcmrStatus, type NewEcmrInput } from '../ecmr/types';
import { normalizePlate } from '../ecmr/format';
import { pickMockDocument } from '../ecmr/seed';
import { STATUS_LABEL_KEY } from '../ecmr/status';
import { EMPTY_FIELD_NOTE_DRAFT, type FieldNoteDraft } from '../ecmr/fieldNotes';
import { FieldNoteInput } from './FieldNoteInput';

type EcmrSubmitFormProps = {
  onSubmit: (input: NewEcmrInput, note: FieldNoteDraft, photo: File | null) => void;
  busy: boolean;
};

const labelClass = 'block text-base font-semibold text-slate-800 dark:text-slate-200';
const inputClass =
  'mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500';

export function EcmrSubmitForm({ onSubmit, busy }: EcmrSubmitFormProps) {
  const { t } = useI18n();
  const [truckPlate, setTruckPlate] = useState('');
  const [trailerPlate, setTrailerPlate] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [driverName, setDriverName] = useState('');
  const [cargoDetails, setCargoDetails] = useState('');
  const [status, setStatus] = useState<EcmrStatus>('Loading');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [fieldNote, setFieldNote] = useState<FieldNoteDraft>(EMPTY_FIELD_NOTE_DRAFT);

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoUrl(URL.createObjectURL(file));
    setPhotoFile(file);
    setPhotoName(file.name);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = {
      truckLicensePlate: normalizePlate(truckPlate),
      trailerLicensePlate: normalizePlate(trailerPlate),
      referenceNumber: referenceNumber.trim(),
      driverName: driverName.trim(),
      cargoDetails: cargoDetails.trim(),
    };
    if (input.truckLicensePlate === '' || input.referenceNumber === '') {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onSubmit(
      {
        ...input,
        status,
        documentUrls: [photoUrl ?? pickMockDocument(Date.now())],
      },
      fieldNote,
      photoFile,
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}>
          {t('driver.form.truckPlate')}
          <input
            className={`${inputClass} font-mono uppercase`}
            value={truckPlate}
            onChange={(event) => setTruckPlate(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
          />
        </label>
        <label className={labelClass}>
          {t('driver.form.trailerPlate')}
          <input
            className={`${inputClass} font-mono uppercase`}
            value={trailerPlate}
            onChange={(event) => setTrailerPlate(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
          />
        </label>
      </div>

      <label className={labelClass}>
        {t('driver.form.reference')}
        <input
          className={`${inputClass} font-mono`}
          value={referenceNumber}
          onChange={(event) => setReferenceNumber(event.target.value)}
          autoComplete="off"
        />
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}>
          {t('driver.form.driverName')}
          <input className={inputClass} value={driverName} onChange={(event) => setDriverName(event.target.value)} autoComplete="off" />
        </label>
        <label className={labelClass}>
          {t('driver.form.status')}
          <select
            className={inputClass}
            value={status}
            onChange={(event) => setStatus(event.target.value as EcmrStatus)}
          >
            {ECMR_STATUSES.map((option) => (
              <option key={option} value={option}>
                {t(STATUS_LABEL_KEY[option])}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className={labelClass}>
        {t('driver.form.cargo')}
        <textarea
          className={`${inputClass} min-h-[96px] resize-y`}
          value={cargoDetails}
          onChange={(event) => setCargoDetails(event.target.value)}
        />
      </label>

      <div>
        <p className={labelClass}>{t('driver.form.photo')}</p>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('driver.form.photoHint')}</p>
        <label className="mt-3 flex cursor-pointer flex-col gap-1 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition-colors hover:border-ocean-500 hover:bg-ocean-50 dark:border-slate-600 dark:bg-slate-800/50 dark:hover:border-ocean-400">
          <span className="text-base font-semibold text-ocean-700 dark:text-ocean-400">
            {photoName ?? t('driver.form.photoPick')}
          </span>
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={handlePhotoChange} />
        </label>
      </div>

      <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <FieldNoteInput draft={fieldNote} onChange={setFieldNote} />
      </section>

      {invalid && (
        <p role="alert" className="rounded-lg bg-danger-50 px-4 py-3 text-base font-medium text-danger-700 dark:bg-danger-900/40 dark:text-danger-300">
          {t('driver.form.invalid')}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-ocean-600 px-6 py-4 text-lg font-semibold text-white shadow-sm transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:focus:ring-offset-slate-900"
      >
        {t('driver.form.submit')}
      </button>
    </form>
  );
}
