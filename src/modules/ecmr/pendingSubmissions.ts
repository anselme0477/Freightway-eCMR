import { isEcmrOrder, normalizeOrder, type EcmrOrder } from './types';

const QUEUE_KEY = 'fw-ecmr-pending-submissions';

export type StoredPhoto = {
  name: string;
  type: string;
  dataUrl: string;
};

export type PendingSubmission = {
  localId: string;
  order: EcmrOrder;
  photo: StoredPhoto | null;
  queuedAt: string;
};

export function readPendingSubmissions(): PendingSubmission[] {
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isPendingSubmission);
  } catch {
    return [];
  }
}

export function writePendingSubmissions(entries: PendingSubmission[]): void {
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(entries));
}

export function enqueueSubmission(order: EcmrOrder, photo: StoredPhoto | null): PendingSubmission {
  const entry: PendingSubmission = {
    localId: crypto.randomUUID(),
    order: normalizeOrder(order),
    photo,
    queuedAt: new Date().toISOString(),
  };
  writePendingSubmissions([...readPendingSubmissions(), entry]);
  return entry;
}

export function removePendingSubmission(localId: string): void {
  writePendingSubmissions(readPendingSubmissions().filter((e) => e.localId !== localId));
}

export async function photoFileToStored(file: File): Promise<StoredPhoto> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  return { name: file.name || 'photo.jpg', type: file.type || 'image/jpeg', dataUrl };
}

export async function storedPhotoToFile(photo: StoredPhoto): Promise<File> {
  const response = await fetch(photo.dataUrl);
  const blob = await response.blob();
  return new File([blob], photo.name, { type: photo.type || blob.type });
}

function isPendingSubmission(value: unknown): value is PendingSubmission {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Partial<PendingSubmission>;
  return typeof row.localId === 'string' && isEcmrOrder(row.order) && typeof row.queuedAt === 'string';
}

/** @deprecated Use readPendingSubmissions — orders only, for legacy call sites */
export function readOfflineQueue(): EcmrOrder[] {
  return readPendingSubmissions().map((e) => e.order);
}

export function clearOfflineQueue(): void {
  writePendingSubmissions([]);
}