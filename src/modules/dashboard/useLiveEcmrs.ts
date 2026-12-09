import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useEcmrStore } from '../ecmr/EcmrStore';
import { fetchEcmrs, mergeRowIntoOrder, subscribeToEcmrs, type EcmrRow } from '../ecmr/ecmrRemote';
import type { EcmrOrder } from '../ecmr/types';

export type LiveSyncStatus = 'loading' | 'ready' | 'error';

const FLASH_MS = 1600;

export function useLiveEcmrs(enabled = true): { status: LiveSyncStatus; retry: () => void; flashedIds: ReadonlySet<string> } {
  const { orders, ingestOrders, replaceOrders } = useEcmrStore();
  const ordersRef = useRef<EcmrOrder[]>(orders);
  const [status, setStatus] = useState<LiveSyncStatus>('loading');
  const [attempt, setAttempt] = useState(0);
  const [flashedIds, setFlashedIds] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    if (flashedIds.size === 0) return;
    const timer = window.setTimeout(() => setFlashedIds(new Set()), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [flashedIds]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const findExisting = (id: string) => ordersRef.current.find((order) => order.id === id);

    setStatus('loading');
    fetchEcmrs()
      .then((rows) => {
        if (!active) return;
        replaceOrders(rows.map((row) => mergeRowIntoOrder(row, findExisting(row.id))));
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    const channel = subscribeToEcmrs(
      (row: EcmrRow) => {
        if (!active) return;
        ingestOrders([mergeRowIntoOrder(row, findExisting(row.id))]);
        setFlashedIds((current) => new Set(current).add(row.id));
      },
      () => {
        if (active) setStatus('error');
      },
    );

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [enabled, attempt, ingestOrders, replaceOrders]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return { status, retry, flashedIds };
}
