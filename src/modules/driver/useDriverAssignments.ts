import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useEcmrStore } from '../ecmr/EcmrStore';
import { mergeRowIntoOrder, fetchMyDriverEcmrs, subscribeToDriverAssignments } from '../ecmr/ecmrRemote';
import type { EcmrOrder } from '../ecmr/types';

export type DriverAssignmentsStatus = 'loading' | 'ready' | 'error';

export function useDriverAssignments(enabled: boolean): {
  orders: EcmrOrder[];
  status: DriverAssignmentsStatus;
  refresh: () => void;
} {
  const { orders, replaceOrders, ingestOrders } = useEcmrStore();
  const ordersRef = useRef(orders);
  const [status, setStatus] = useState<DriverAssignmentsStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  const applyRows = useCallback(
    (replace: boolean) => {
      void fetchMyDriverEcmrs()
        .then((rows) => {
          const mapped = rows.map((row) => mergeRowIntoOrder(row, ordersRef.current.find((o) => o.id === row.id)));
          if (replace) replaceOrders(mapped);
          else ingestOrders(mapped);
          setStatus('ready');
        })
        .catch(() => setStatus('error'));
    },
    [ingestOrders, replaceOrders],
  );

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setStatus('loading');
    void fetchMyDriverEcmrs()
      .then((rows) => {
        if (!active) return;
        replaceOrders(rows.map((row) => mergeRowIntoOrder(row, ordersRef.current.find((o) => o.id === row.id))));
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    const channel = subscribeToDriverAssignments(
      () => {
        if (!active) return;
        applyRows(false);
      },
      () => {
        if (active) setStatus('error');
      },
    );

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [enabled, attempt, applyRows, replaceOrders]);

  const refresh = useCallback(() => {
    setAttempt((n) => n + 1);
    setStatus('loading');
    applyRows(true);
  }, [applyRows]);

  return { orders, status, refresh };
}