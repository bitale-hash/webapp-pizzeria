// src/hooks/useWaiterCheckout.ts 

import { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';

export interface WaiterOrderMeta {
  orderType: 'table';
  tableNumber: string;
  deliveryAddress: null;
  covers: number;
  isPaid: boolean;
  role: 'cameriere';
}

export type SendWaiterOrderFn = (
  customerName: string,
  pickupTime?: string,
  orderMeta?: WaiterOrderMeta
) => Promise<string | number | null | undefined>;

function normalizeCovers(rawCovers: string): number {
  const parsed = parseInt(rawCovers, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 1;
  }
  return parsed;
}

export function useWaiterCheckout(
  totalPrice: number,
  sendOrder: SendWaiterOrderFn,
  availablePickupSlots: string[]
) {
  const [tableNumber, setTableNumber] = useState<string>('1');
  const [covers, setCovers] = useState<string>('1');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [displayTotal, setDisplayTotal] = useState(totalPrice);

  const { cartError, setCartError, calculateFinalTotal } = useCart();

  useEffect(() => {
    const updateDisplayTotal = async () => {
      const coversNum = normalizeCovers(covers);
      const computed = await calculateFinalTotal('table', coversNum);
      setDisplayTotal(computed);
    };
    updateDisplayTotal();
  }, [totalPrice, covers, calculateFinalTotal]);

  const handleWaiterSendOrder = async (setIsCartOpen: (isOpen: boolean) => void) => {
    if (isSubmitting) return;

    const tableNum = parseInt(tableNumber, 10);
    if (!tableNumber || isNaN(tableNum) || tableNum <= 0) {
      setLocalError('Inserisci un numero di tavolo valido.');
      return;
    }

    setIsSubmitting(true);
    setCartError(null);
    setLocalError(null);

    try {
      const finalSlot =
        availablePickupSlots && availablePickupSlots.length > 0
          ? availablePickupSlots[0]
          : '19:00';

      const orderMeta: WaiterOrderMeta = {
        orderType: 'table',
        tableNumber,
        deliveryAddress: null,
        covers: normalizeCovers(covers),
        isPaid: false,
        role: 'cameriere',
      };

      const result = await sendOrder(`Tavolo ${tableNumber} (Cameriere)`, finalSlot, orderMeta);

      if (!result || (typeof result === 'string' && result.startsWith('ERRORE:'))) {
        if (typeof result === 'string') {
          setLocalError(result.replace('ERRORE:', '').trim());
        }
        setIsSubmitting(false);
        return;
      }

      setIsCartOpen(false);
    } catch (err) {
      console.error('Errore invio ordine cameriere:', err);
      setLocalError("Errore imprevisto durante l'invio dell'ordine.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    tableNumber,
    setTableNumber,
    covers,
    setCovers,
    localError,
    setLocalError,
    isSubmitting,
    displayTotal,
    cartError,
    setCartError,
    handleWaiterSendOrder,
  };
}