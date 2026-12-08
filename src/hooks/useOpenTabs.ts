// src/hooks/useOpenTabs 
import { useState, useEffect, useCallback } from 'react';

export interface OpenTabItem {
  id: number;
  name: string;
  notes?: string | null;
  unitPrice?: number;
  price?: number;
  quantity: number;
  quantityPaid: number;
}

export interface OpenTabOrder {
  id: string | number;
  tableNumber?: string | number;
  customerName?: string;
  totalPrice: number | string;
  items: OpenTabItem[];
}

export function useOpenTabs() {
  const [orders, setOrders] = useState<OpenTabOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<OpenTabOrder | null>(null);
  const [paymentSelection, setPaymentSelection] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const fetchOpenTabs = useCallback(async () => {
    try {
      const res = await fetch('/api/orders');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        const open = data.orders.filter(
          (order: OpenTabOrder) =>
            Array.isArray(order.items) &&
            order.items.some((item) => item.quantityPaid < item.quantity)
        );
        setOrders(open);
      }
    } catch (err) {
      console.error('Errore caricamento Open Tab:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOpenTabs();
  }, [fetchOpenTabs]);

  const handleQuantityChange = (
    itemId: number,
    delta: number,
    maxQty: number,
    currentPaid: number
  ) => {
    setPaymentSelection((prev) => {
      const currentVal = prev[itemId] || 0;
      const unpaidMax = Math.max(0, maxQty - currentPaid);
      const newVal = Math.max(0, Math.min(unpaidMax, currentVal + delta));
      return { ...prev, [itemId]: newVal };
    });
  };

  const getSelectedItemsSummary = (): string[] => {
    if (!selectedOrder) return [];
    const list: string[] = [];
    let totalSelectedAmount = 0;

    selectedOrder.items.forEach((item) => {
      const qty = paymentSelection[item.id] || 0;
      if (qty > 0) {
        const itemName =
          item.notes === 'Coperto' || item.name === 'Coperto'
            ? 'Coperto'
            : item.name;
        const unitPrice = Number(item.unitPrice ?? item.price ?? 0) || 0;
        const subtotal = Math.round(unitPrice * qty * 100) / 100;
        totalSelectedAmount = Math.round((totalSelectedAmount + subtotal) * 100) / 100;
        list.push(`${qty}x ${itemName} - € ${subtotal.toFixed(2)}`);
      }
    });

    if (list.length > 0) {
      list.push('-------------------');
      list.push(`Totale da Incassare: € ${totalSelectedAmount.toFixed(2)}`);
    }

    return list;
  };

  const handlePaySelected = async () => {
    if (!selectedOrder) return;

    const itemsToPay = Object.entries(paymentSelection)
      .filter(([, qty]) => Number(qty) > 0)
      .map(([itemId, qty]) => ({
        orderItemId: Number(itemId),
        quantityToPay: Number(qty),
      }));

    if (itemsToPay.length === 0) {
      alert('Seleziona almeno un articolo da pagare.');
      setIsConfirmOpen(false);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders/pay', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: selectedOrder.id,
          itemsToPay,
        }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setPaymentSelection({});
        setSelectedOrder(null);
        setIsConfirmOpen(false);
        await fetchOpenTabs();
      } else {
        alert('Errore: ' + (data?.error || 'Impossibile registrare il pagamento.'));
      }
    } catch (err) {
      console.error('Errore durante il pagamento:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return {
    orders,
    loading,
    selectedOrder,
    setSelectedOrder,
    paymentSelection,
    setPaymentSelection,
    submitting,
    isConfirmOpen,
    setIsConfirmOpen,
    handleQuantityChange,
    getSelectedItemsSummary,
    handlePaySelected,
    fetchOpenTabs,
  };
}