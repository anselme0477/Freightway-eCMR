import { useCallback, useEffect, useRef, useState } from 'react';
import type { EcmrOrder } from '../../ecmr/types';
import { diffOrderEvents, type NotificationItem } from './orderEvents';

const MAX_ITEMS = 50;
const MAX_TOASTS = 3;

export type OrderNotifications = {
  items: NotificationItem[];
  unreadCount: number;
  toasts: NotificationItem[];
  criticalAlert: NotificationItem | null;
  markAllRead: () => void;
  dismissToast: (id: string) => void;
  dismissCritical: () => void;
};

export function useOrderNotifications(orders: EcmrOrder[]): OrderNotifications {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const [criticalId, setCriticalId] = useState<string | null>(null);
  const previousRef = useRef(orders);

  useEffect(() => {
    const events = diffOrderEvents(previousRef.current, orders, new Date().toISOString());
    previousRef.current = orders;
    if (events.length === 0) return;

    const fresh: NotificationItem[] = events.map((event) => ({ ...event, read: false }));
    setItems((current) => [...fresh, ...current].slice(0, MAX_ITEMS));
    setToasts((current) => [...current, ...fresh.filter((item) => item.kind !== 'discrepancy')].slice(-MAX_TOASTS));

    const critical = fresh.find((item) => item.kind === 'discrepancy');
    if (critical) setCriticalId(critical.id);
  }, [orders]);

  const markAllRead = useCallback(() => setItems((current) => current.map((item) => ({ ...item, read: true }))), []);
  const dismissToast = useCallback((id: string) => setToasts((current) => current.filter((item) => item.id !== id)), []);
  const dismissCritical = useCallback(() => setCriticalId(null), []);

  const criticalAlert = items.find((item) => item.id === criticalId) ?? null;

  return {
    items,
    unreadCount: items.filter((item) => !item.read).length,
    toasts,
    criticalAlert,
    markAllRead,
    dismissToast,
    dismissCritical,
  };
}
