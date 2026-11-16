import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import { ecmrReducer, type EcmrAction } from './ecmrReducer';
import { loadInitialOrders, saveOrders } from './orderStorage';
import type { EcmrSignature, EcmrStatus, FieldNote, LocationStamp, EcmrOrder } from './types';

type ChannelMessage =
  | { kind: 'action'; action: EcmrAction }
  | { kind: 'request' }
  | { kind: 'snapshot'; orders: EcmrOrder[] };

type EcmrStoreValue = {
  orders: EcmrOrder[];
  addOrder: (order: EcmrOrder) => void;
  ingestOrders: (orders: EcmrOrder[]) => void;
  replaceOrders: (orders: EcmrOrder[]) => void;
  changeStatus: (id: string, status: EcmrStatus) => void;
  approveOrder: (id: string) => void;
  addSignature: (id: string, signature: EcmrSignature, location: LocationStamp | null, note: FieldNote | null) => void;
};

const EcmrStoreContext = createContext<EcmrStoreValue | null>(null);

const CHANNEL_NAME = 'elh-ecmr-sync';

export function EcmrStoreProvider({ children }: { children: ReactNode }) {
  const [orders, dispatch] = useReducer(ecmrReducer, undefined, loadInitialOrders);
  const ordersRef = useRef(orders);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    ordersRef.current = orders;
    saveOrders(orders);
  }, [orders]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;

    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<ChannelMessage>) => {
      const message = event.data;
      if (message.kind === 'action') {
        dispatch(message.action);
      } else if (message.kind === 'snapshot') {
        dispatch({ type: 'replace', orders: message.orders });
      } else {
        channel.postMessage({ kind: 'snapshot', orders: ordersRef.current } satisfies ChannelMessage);
      }
    };
    channelRef.current = channel;
    channel.postMessage({ kind: 'request' } satisfies ChannelMessage);

    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, []);

  const commit = useCallback((action: EcmrAction) => {
    dispatch(action);
    channelRef.current?.postMessage({ kind: 'action', action } satisfies ChannelMessage);
  }, []);

  const addOrder = useCallback((order: EcmrOrder) => commit({ type: 'add', order }), [commit]);

  const ingestOrders = useCallback((incoming: EcmrOrder[]) => commit({ type: 'ingest', orders: incoming }), [commit]);

  const replaceOrders = useCallback((next: EcmrOrder[]) => commit({ type: 'replace', orders: next }), [commit]);

  const changeStatus = useCallback(
    (id: string, status: EcmrStatus) =>
      commit({ type: 'changeStatus', id, status, source: 'dispatcher', at: new Date().toISOString() }),
    [commit],
  );

  const approveOrder = useCallback(
    (id: string) => commit({ type: 'approve', id, at: new Date().toISOString() }),
    [commit],
  );

  const addSignature = useCallback(
    (id: string, signature: EcmrSignature, location: LocationStamp | null, note: FieldNote | null) =>
      commit({ type: 'addSignature', id, signature, location, note }),
    [commit],
  );

  const value = useMemo<EcmrStoreValue>(
    () => ({ orders, addOrder, ingestOrders, replaceOrders, changeStatus, approveOrder, addSignature }),
    [orders, addOrder, ingestOrders, replaceOrders, changeStatus, approveOrder, addSignature],
  );

  return <EcmrStoreContext.Provider value={value}>{children}</EcmrStoreContext.Provider>;
}

export function useEcmrStore(): EcmrStoreValue {
  const context = useContext(EcmrStoreContext);
  if (!context) throw new Error('useEcmrStore must be used inside EcmrStoreProvider');
  return context;
}
