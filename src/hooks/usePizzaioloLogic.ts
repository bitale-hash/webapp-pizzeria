// src/hooks/usePizzaioloLogic.ts

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePizzeria } from '../context/PizzeriaContext';
import { useOrders } from '../context/OrderContext';

export interface PizzaioloOrderItem {
  id?: number | string;
  name?: string;
  quantity?: number;
  departmentId?: number | string | null;
  categoryId?: number | string | null;
  productId?: number | string | null;
  [key: string]: unknown;
}

export interface PizzaioloOrder {
  id: string;
  status: string;
  time: string;
  pickupTime?: string;
  customerName: string;
  orderType?: string;
  tableNumber?: string | number | null;
  covers?: number | null;
  deliveryAddress?: string | null;
  delivery_address?: string | null;
  items: PizzaioloOrderItem[];
  totalPrice?: number;
  [key: string]: unknown;
}

const EXCLUDED_DELAY_STATUSES = ['completed', 'ready', 'delivering'];

export function usePizzaioloLogic() {
  const { user } = useAuth();
  const { menu, categories, departments } = usePizzeria();
  const { orders, completedOrders, advanceOrderStatus, fetchOrders } = useOrders();

  const [showHistory, setShowHistory] = useState(false);
  const [selectedDepartmentFilter, setSelectedDepartmentFilter] = useState<string | number>('all');
  const [isDelayingOrders, setIsDelayingOrders] = useState(false);
  const [delayFeedback, setDelayFeedback] = useState<string | null>(null);

  const [delayModal, setDelayModal] = useState<{
    isOpen: boolean;
    minutes: number;
    eligibleCount: number;
  }>({ isOpen: false, minutes: 15, eligibleCount: 0 });

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    orderId: string | null;
    targetStatus: 'baking' | 'ready' | 'completed' | null;
  }>({ isOpen: false, orderId: null, targetStatus: null });

  const prevPendingCount = useRef<number>(0);

  const playAlertSound = useCallback(() => {
    let ctx: AudioContext | null = null;
    try {
      const AudioContextWindow =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextWindow) return;
      ctx = new AudioContextWindow();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {
      console.error('Errore riproduzione audio:', e);
    } finally {
      if (ctx && typeof ctx.close === 'function') {
        void ctx.close().catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    const currentPending = orders.filter((o) => o.status === 'pending').length;
    if (currentPending > prevPendingCount.current) {
      playAlertSound();
    }
    prevPendingCount.current = currentPending;
  }, [orders, playAlertSound]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof fetchOrders === 'function') {
        fetchOrders();
      }
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const handleDelayAllOrders = () => {
    const eligibleOrders = orders.filter(
      (order) => !EXCLUDED_DELAY_STATUSES.includes(String(order.status || '').toLowerCase())
    );
    setDelayFeedback(null);
    setDelayModal({
      isOpen: true,
      minutes: 15,
      eligibleCount: eligibleOrders.length,
    });
  };

  const closeDelayModal = () => {
    if (isDelayingOrders) return;
    setDelayModal((prev) => ({ ...prev, isOpen: false }));
  };

  const handleConfirmDelayAllOrders = async () => {
    if (isDelayingOrders) return;

    const eligibleIds = orders
      .filter((order) => !EXCLUDED_DELAY_STATUSES.includes(String(order.status || '').toLowerCase()))
      .map((order) => order.id);

    if (eligibleIds.length === 0) {
      setDelayFeedback('Nessun ordine idoneo da posticipare (gli ordini pronti o completati vengono esclusi).');
      return;
    }

    setIsDelayingOrders(true);
    setDelayFeedback(null);

    try {
      const res = await fetch('/api/orders/delay-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          minutes: delayModal.minutes,
          excludeStatuses: EXCLUDED_DELAY_STATUSES,
          orderIds: eligibleIds,
        }),
      });
      const data = await res.json().catch(() => null);

      if (res.ok && data?.success) {
        if (typeof fetchOrders === 'function') {
          await fetchOrders();
        }
        setDelayModal((prev) => ({ ...prev, isOpen: false }));
      } else {
        setDelayFeedback(
          data?.error || 'Errore durante il posticipo degli ordini.'
        );
      }
    } catch (err) {
      console.error('Errore di rete:', err);
      setDelayFeedback('Errore di rete durante il posticipo degli ordini.');
    } finally {
      setIsDelayingOrders(false);
    }
  };

  const handleAdvanceClick = (id: string, currentStatus: string) => {
    const order = orders.find((o) => o.id === id);

    if (currentStatus === 'pending') {
      advanceOrderStatus(id, 'preparing');
    } else if (currentStatus === 'preparing') {
      setConfirmModal({ isOpen: true, orderId: id, targetStatus: 'baking' });
    } else if (currentStatus === 'baking') {
      const typedOrder = order as unknown as { deliveryAddress?: string; tableNumber?: string | number };
      const deliveryAddr = typedOrder?.deliveryAddress;
      const tableNum = typedOrder?.tableNumber;

      const hasDestination = Boolean(
        (deliveryAddr && typeof deliveryAddr === 'string' && deliveryAddr.trim() !== '') ||
          (tableNum !== null && tableNum !== undefined && String(tableNum).trim() !== '')
      );

      if (hasDestination) {
        setConfirmModal({ isOpen: true, orderId: id, targetStatus: 'ready' });
      } else {
        setConfirmModal({ isOpen: true, orderId: id, targetStatus: 'completed' });
      }
    } else if (currentStatus === 'ready') {
      advanceOrderStatus(id, 'completed');
    }
  };

  const handleConfirmAction = () => {
    if (confirmModal.orderId && confirmModal.targetStatus) {
      advanceOrderStatus(confirmModal.orderId, confirmModal.targetStatus);
    }
    setConfirmModal({ isOpen: false, orderId: null, targetStatus: null });
  };

  const itemBelongsToDepartment = (item: Record<string, any>, targetDeptId: string | number) => {
    let itemDeptId = item.departmentId ? Number(item.departmentId) : null;
    if (!itemDeptId && item.categoryId) {
      const foundCat = categories.find((c: Record<string, any>) => Number(c.id) === Number(item.categoryId));
      if (foundCat && foundCat.departmentId) itemDeptId = Number(foundCat.departmentId);
    }
    if (!itemDeptId && item.productId && menu && menu.length > 0) {
      const foundProd = menu.find((p: Record<string, any>) => Number(p.id) === Number(item.productId));
      if (foundProd && foundProd.categoryId) {
        const foundCat = categories.find((c: Record<string, any>) => Number(c.id) === Number(foundProd.categoryId));
        if (foundCat && foundCat.departmentId) itemDeptId = Number(foundCat.departmentId);
      }
    }
    if (itemDeptId !== null && itemDeptId !== undefined) {
      return Number(itemDeptId) === Number(targetDeptId);
    }
    const targetDept = departments.find((d: Record<string, any>) => Number(d.id) === Number(targetDeptId));
    if (targetDept && String(targetDept.name).toLowerCase().includes('pizz')) return true;
    return false;
  };

  const sortedOrders = useMemo(() => {
    let list = orders.filter(
      (order) => order.status !== 'ready' && order.status !== 'delivering' && order.status !== 'completed'
    );

    if (selectedDepartmentFilter !== 'all') {
      list = list.filter(
        (order) =>
          order.items &&
          order.items.some((item: Record<string, any>) => itemBelongsToDepartment(item, selectedDepartmentFilter))
      );
    }
    return list.sort((a, b) => {
      const isPriorityA = a.status === 'preparing' || a.status === 'baking';
      const isPriorityB = b.status === 'preparing' || b.status === 'baking';
      if (isPriorityA && !isPriorityB) return -1;
      if (!isPriorityA && isPriorityB) return 1;
      if (!a.pickupTime) return 1;
      if (!b.pickupTime) return -1;
      return a.pickupTime.localeCompare(b.pickupTime);
    });
  }, [orders, selectedDepartmentFilter, categories, menu, departments]);

  return {
    user,
    departments,
    orders,
    completedOrders,
    showHistory,
    setShowHistory,
    selectedDepartmentFilter,
    setSelectedDepartmentFilter,
    confirmModal,
    setConfirmModal,
    delayModal,
    closeDelayModal,
    isDelayingOrders,
    delayFeedback,
    handleConfirmDelayAllOrders,
    sortedOrders,
    handleDelayAllOrders,
    handleAdvanceClick,
    handleConfirmAction,
    advanceOrderStatus,
  };
}