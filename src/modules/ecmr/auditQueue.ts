import { useEffect } from 'react';
import { insertEcmrAuditLog, type EcmrAuditInput } from './ecmrAudit';

const AUDIT_QUEUE_KEY = 'elh-ecmr-audit-queue';
let flushing = false;

export function readAuditQueue(): EcmrAuditInput[] {
  try {
    const raw = window.localStorage.getItem(AUDIT_QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EcmrAuditInput[]) : [];
  } catch {
    return [];
  }
}

function writeAuditQueue(entries: EcmrAuditInput[]): void {
  window.localStorage.setItem(AUDIT_QUEUE_KEY, JSON.stringify(entries));
}

export function queueAuditLog(entry: EcmrAuditInput): number {
  const queue = [...readAuditQueue(), entry];
  writeAuditQueue(queue);
  return queue.length;
}

export async function flushAuditQueue(): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  try {
    const queue = readAuditQueue();
    if (queue.length === 0) return 0;
    const remaining: EcmrAuditInput[] = [];
    for (const entry of queue) {
      try {
        await insertEcmrAuditLog(entry);
      } catch {
        remaining.push(entry);
      }
    }
    writeAuditQueue(remaining);
    return queue.length - remaining.length;
  } finally {
    flushing = false;
  }
}

export function useAuditQueueSync(onSynced?: (flushed: number) => void): void {
  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      void flushAuditQueue().then((flushed) => {
        if (!cancelled && flushed > 0) onSynced?.(flushed);
      });
    };
    sync();
    window.addEventListener('online', sync);
    return () => {
      cancelled = true;
      window.removeEventListener('online', sync);
    };
  }, [onSynced]);
}
