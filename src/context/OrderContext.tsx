// src/context/OrderContext.tsx
'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';

export interface OrderItem {
  id?: string | number;
  productId?: number;
  name: string;
  quantity: number;
  unitPrice?: number;
  selectedExtras?: string[];
  notes?: string | null;
}

export interface KdsOrder {
  id: string;
  customerName: string;
  items: OrderItem[];
  status:
    | 'pending'
    | 'preparing'
    | 'baking'
    | 'ready'
    | 'delivering'
    | 'completed';
  time: string;
  totalPrice: number;
  pickupTime: string;
  orderType?: 'counter' | 'table' | 'delivery' | 'pickup';
  tableNumber?: number | null;
  deliveryAddress?: string | null;
  covers?: number | null;
}

export interface OvenCapacity {
  id: string;
  name: string;
  capacity: number;
}

interface OrderContextType {
  orders: KdsOrder[];
  completedOrders: KdsOrder[];
  ovensConfig: OvenCapacity[];
  isLoading: boolean;
  error: string | null;
  setOrders: React.Dispatch<React.SetStateAction<KdsOrder[]>>;
  setCompletedOrders: React.Dispatch<React.SetStateAction<KdsOrder[]>>;
  advanceOrderStatus: (
    id: string,
    targetStatus?: KdsOrder['status']
  ) => Promise<void>;
  generateDailyOrderId: () => string;
  fetchOrders: () => Promise<void>;
}

const OrderContext = createContext<OrderContextType | undefined>(undefined);

function parseOvensFromSettings(
  settings: Record<string, unknown>
): OvenCapacity[] {
  const loadedOvens: OvenCapacity[] = [];

  for (const key of Object.keys(settings)) {
    if (!key.startsWith('oven_')) continue;
    const rawCap = settings[key];
    const capacity = Number(rawCap);
    if (!Number.isFinite(capacity) || capacity <= 0) continue;

    const suffix = key.slice('oven_'.length).trim();
    loadedOvens.push({
      id: key,
      name: suffix ? `Forno ${suffix}` : 'Forno',
      capacity,
    });
  }

  return loadedOvens;
}

export const OrderProvider = ({ children }: { children: React.ReactNode }) => {
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [completedOrders, setCompletedOrders] = useState<KdsOrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [ovensConfig, setOvensConfig] = useState<OvenCapacity[]>([
    { id: 'oven_1', name: 'Forno 1', capacity: 10 },
  ]);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch('/api/orders', { cache: 'no-store' });
      const data: unknown = await res.json().catch(() => null);

      if (
        !res.ok ||
        typeof data !== 'object' ||
        data === null ||
        (data as { success?: boolean }).success === false
      ) {
        const msg =
          typeof data === 'object' &&
          data !== null &&
          typeof (data as { error?: unknown }).error === 'string'
            ? (data as { error: string }).error
            : 'Errore caricamento ordini dal database';
        setError(msg);
        return;
      }

      const list = (data as { orders?: unknown }).orders;
      if (Array.isArray(list)) {
        const typedOrders = list as KdsOrder[];
        const active = typedOrders.filter((o) => o.status !== 'completed');
        const completed = typedOrders.filter((o) => o.status === 'completed');

        setOrders(active);
        setCompletedOrders(completed);
      }
      setError(null);
    } catch (err: unknown) {
      console.error('Errore caricamento ordini dal database:', err);
      setError('Errore di rete nel caricamento degli ordini');
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      setIsLoading(true);
      try {
        const [settingsRes] = await Promise.all([
          fetch('/api/settings', { cache: 'no-store' }).catch(() => null),
          fetchOrders(),
        ]);

        if (settingsRes && settingsRes.ok) {
          const settingsData: unknown = await settingsRes
            .json()
            .catch(() => null);
          if (
            active &&
            typeof settingsData === 'object' &&
            settingsData !== null &&
            (settingsData as { success?: boolean }).success !== false
          ) {
            const rawSettings = (settingsData as { settings?: unknown })
              .settings;
            if (
              typeof rawSettings === 'object' &&
              rawSettings !== null &&
              !Array.isArray(rawSettings)
            ) {
              const parsedOvens = parseOvensFromSettings(
                rawSettings as Record<string, unknown>
              );
              if (parsedOvens.length > 0) {
                setOvensConfig(parsedOvens);
              }
            }
          }
        }
      } catch (err: unknown) {
        console.error('Errore caricamento forni nel contesto ordini:', err);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadInitial();
    return () => {
      active = false;
    };
  }, [fetchOrders]);

  const generateDailyOrderId = () => {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const getPart = (type: string) =>
      parts.find((p) => p.type === type)?.value || '00';

    const year = getPart('year');
    const month = getPart('month');
    const day = getPart('day');
    const hours = getPart('hour') === '24' ? '00' : getPart('hour');
    const minutes = getPart('minute');

    const todayKey = `${year}${month}${day}`;
    const storedDate = localStorage.getItem('order_date_key');
    let currentCounter = parseInt(
      localStorage.getItem('order_daily_counter') || '0',
      10
    );

    if (Number.isNaN(currentCounter) || currentCounter < 0) {
      currentCounter = 0;
    }

    if (storedDate !== todayKey) {
      currentCounter = 0;
      localStorage.setItem('order_date_key', todayKey);
    }

    currentCounter += 1;
    localStorage.setItem('order_daily_counter', String(currentCounter));

    return `${todayKey}-${hours}${minutes}-${currentCounter}`;
  };

  const advanceOrderStatus = async (
    id: string,
    targetStatus?: KdsOrder['status']
  ) => {
    const orderToUpdate = [...orders, ...completedOrders].find(
      (o) => o.id === id
    );
    if (!orderToUpdate) return;

    let nextStatus: KdsOrder['status'] = targetStatus || orderToUpdate.status;

    if (!targetStatus) {
      if (orderToUpdate.status === 'pending') {
        nextStatus = 'preparing';
      } else if (orderToUpdate.status === 'preparing') {
        nextStatus = 'baking';
      } else if (orderToUpdate.status === 'baking') {
        if (
          orderToUpdate.orderType === 'counter' ||
          orderToUpdate.orderType === 'pickup'
        ) {
          nextStatus = 'completed';
        } else {
          nextStatus = 'ready';
        }
      } else if (orderToUpdate.status === 'ready') {
        if (orderToUpdate.orderType === 'delivery') {
          nextStatus = 'delivering';
        } else if (orderToUpdate.orderType === 'table') {
          nextStatus = 'completed';
        }
      } else if (orderToUpdate.status === 'delivering') {
        nextStatus = 'completed';
      }
    }

    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data: unknown = await res.json().catch(() => null);
      const isOk =
        res.ok &&
        typeof data === 'object' &&
        data !== null &&
        (data as { success?: boolean }).success !== false;

      if (!isOk) {
        const errMsg =
          typeof data === 'object' &&
          data !== null &&
          typeof (data as { error?: unknown }).error === 'string'
            ? (data as { error: string }).error
            : 'Errore aggiornamento stato nel DB';
        console.error('Errore aggiornamento stato nel DB:', errMsg);
        setError(errMsg);
        return;
      }
    } catch (e: unknown) {
      console.error('Errore di rete aggiornamento stato ordine sul DB:', e);
      setError("Errore di rete nell'aggiornamento dello stato ordine");
      return;
    }

    setError(null);

    if (nextStatus === 'completed') {
      const finishedOrder: KdsOrder = {
        ...orderToUpdate,
        status: 'completed',
      };
      setCompletedOrders((prevCompleted) => [
        finishedOrder,
        ...prevCompleted.filter((o) => o.id !== id),
      ]);
      setOrders((prevOrders) => prevOrders.filter((o) => o.id !== id));
    } else {
      setOrders((prevOrders) =>
        prevOrders.map((order) =>
          order.id === id ? { ...order, status: nextStatus } : order
        )
      );
    }
  };

  return (
    <OrderContext.Provider
      value={{
        orders,
        completedOrders,
        ovensConfig,
        isLoading,
        error,
        setOrders,
        setCompletedOrders,
        advanceOrderStatus,
        generateDailyOrderId,
        fetchOrders,
      }}
    >
      {children}
    </OrderContext.Provider>
  );
};

export const useOrders = () => {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error(
      'useOrders deve essere usato all\'interno di un OrderProvider'
    );
  }
  return context;
};