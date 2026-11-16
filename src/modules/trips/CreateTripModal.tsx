import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { VEHICLE_TYPES, type Trip, type VehicleType } from './types';

type CreateTripModalProps = {
  onClose: () => void;
  onCreated: (trip: Trip) => void;
};

type TripForm = {
  origin: string;
  destination: string;
  plate: string;
  adr: string;
  vehicle: VehicleType;
  distance: string;
};

const EMPTY_FORM: TripForm = {
  origin: '',
  destination: '',
  plate: '',
  adr: '',
  vehicle: 'artic_diesel',
  distance: '',
};

const inputClass =
  'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

export function CreateTripModal({ onClose, onCreated }: CreateTripModalProps) {
  const { t } = useI18n();
  const [form, setForm] = useState<TripForm>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const updateField = <K extends keyof TripForm>(key: K, value: TripForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const origin = form.origin.trim();
    const destination = form.destination.trim();
    const plate = form.plate.trim();
    const adr = form.adr.trim();
    const distance = Number(form.distance);

    if (!origin || !destination || !plate || !adr || !Number.isFinite(distance) || distance <= 0) {
      setError(t('trips.form.invalid'));
      return;
    }

    setError(null);
    onCreated({
      id: crypto.randomUUID(),
      origin,
      destination,
      plate,
      adr_code: adr,
      vehicle_type: form.vehicle,
      distance_km: distance,
      status: 'active',
      seal_numbers: null,
      pressure_bar: null,
      temperature_c: null,
      eftco_certificate_name: null,
      created_at: new Date().toISOString(),
      completed_at: null,
      trip_events: [],
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-trip-title"
        className="animate-fade-in max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:max-w-lg sm:rounded-2xl dark:bg-slate-900"
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 id="create-trip-title" className="text-lg font-semibold leading-tight">
            {t('trips.form.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              {t('trips.form.origin')}
              <input className={inputClass} value={form.origin} onChange={(e) => updateField('origin', e.target.value)} />
            </label>
            <label className="block text-sm font-medium">
              {t('trips.form.destination')}
              <input className={inputClass} value={form.destination} onChange={(e) => updateField('destination', e.target.value)} />
            </label>
            <label className="block text-sm font-medium">
              {t('trips.form.plate')}
              <input className={inputClass} value={form.plate} onChange={(e) => updateField('plate', e.target.value)} />
            </label>
            <label className="block text-sm font-medium">
              {t('trips.form.adr')}
              <input className={inputClass} value={form.adr} onChange={(e) => updateField('adr', e.target.value)} />
            </label>
            <label className="block text-sm font-medium">
              {t('trips.form.vehicle')}
              <select
                className={inputClass}
                value={form.vehicle}
                onChange={(e) => updateField('vehicle', e.target.value as VehicleType)}
              >
                {VEHICLE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`vehicle.${type}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              {t('trips.form.distance')}
              <input
                type="number"
                min="0"
                step="0.1"
                inputMode="decimal"
                className={inputClass}
                value={form.distance}
                onChange={(e) => updateField('distance', e.target.value)}
              />
            </label>
          </div>

          {error && (
            <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700 dark:bg-danger-900/40 dark:text-danger-300">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-md bg-ocean-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ocean-700"
            >
              {t('common.add')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
