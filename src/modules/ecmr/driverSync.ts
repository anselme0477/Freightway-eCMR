import { flushAuditQueue } from './auditQueue';
import { insertEcmrAuditLog } from './ecmrAudit';
import { assertCanCreateEcmr } from '../billing/ecmrUsageGate';
import { insertEcmr, saveEcmrSignature, toEcmrInsert, uploadEcmrPhoto } from './ecmrRemote';
import {
  readPendingSubmissions,
  removePendingSubmission,
  storedPhotoToFile,
  type PendingSubmission,
} from './pendingSubmissions';
import { readPendingSignatures, removePendingSignature } from './pendingSignatures';
import type { EcmrOrder } from './types';

export type DriverSyncResult = {
  submissionsSynced: number;
  submissionsFailed: number;
  signaturesSynced: number;
  signaturesFailed: number;
  auditsSynced: number;
  syncedOrders: EcmrOrder[];
};

async function syncOneSubmission(tenantId: string, entry: PendingSubmission): Promise<EcmrOrder> {
  const photoFile = entry.photo ? await storedPhotoToFile(entry.photo) : null;
  await assertCanCreateEcmr();
  const documentUrl = photoFile ? await uploadEcmrPhoto(photoFile, tenantId) : null;
  const row = await insertEcmr(toEcmrInsert(tenantId, entry.order, documentUrl));
  return {
    ...entry.order,
    id: row.id,
    documentUrls: documentUrl ? [documentUrl] : entry.order.documentUrls,
  };
}

export async function syncDriverOutbox(tenantId: string): Promise<DriverSyncResult> {
  const auditsSynced = await flushAuditQueue();
  let submissionsSynced = 0;
  let submissionsFailed = 0;
  let signaturesSynced = 0;
  let signaturesFailed = 0;
  const syncedOrders: EcmrOrder[] = [];

  const submissions = readPendingSubmissions();
  for (const entry of submissions) {
    try {
      const saved = await syncOneSubmission(tenantId, entry);
      removePendingSubmission(entry.localId);
      submissionsSynced += 1;
      syncedOrders.push(saved);
    } catch {
      submissionsFailed += 1;
    }
  }

  for (const entry of readPendingSignatures()) {
    if (entry.tenantId !== tenantId) continue;
    try {
      await saveEcmrSignature(entry.ecmrId, entry.signature, entry.location);
      const audit = {
        tenantId: entry.tenantId,
        ecmrId: entry.ecmrId,
        referenceNumber: entry.referenceNumber,
        event: 'signature' as const,
        role: entry.signature.role,
        latitude: entry.location?.lat ?? null,
        longitude: entry.location?.lng ?? null,
        accuracyM: null,
        capturedAt: entry.signature.signedAt,
      };
      await insertEcmrAuditLog(audit).catch(() => undefined);
      removePendingSignature(entry.localId);
      signaturesSynced += 1;
    } catch {
      signaturesFailed += 1;
    }
  }

  return {
    submissionsSynced,
    submissionsFailed,
    signaturesSynced,
    signaturesFailed,
    auditsSynced,
    syncedOrders,
  };
}

export function pendingOutboxCounts(): { submissions: number; signatures: number } {
  return {
    submissions: readPendingSubmissions().length,
    signatures: readPendingSignatures().length,
  };
}