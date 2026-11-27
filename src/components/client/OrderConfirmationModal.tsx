// components/client/OrderConfirmationModal.tsx
'use client';

import React from 'react';
import { useCart } from '../../context/CartContext';
import styles from './OrderConfirmationModal.module.css';

interface ExtraItem {
  id?: number | string;
  name: string;
  price: number;
}

interface IngredientItem {
  id: number | string;
  name: string;
  isSpecial?: boolean;
}

interface OrderItem {
  id: string | number;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  extras?: ExtraItem[];
  ingredients?: IngredientItem[];
}

interface OrderConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderData: {
    id: string | number;
    customerName: string;
    pickupTime: string;
    totalPrice: number;
    grossTotal?: number;
    discountAmount?: number;
    couponCode?: string | null;
    orderType?: string;
    covers?: number | null;
    tableServiceFee?: number;
    deliveryFee?: number;
    items: OrderItem[];
  } | null;
}

export default function OrderConfirmationModal({ isOpen, onClose, orderData }: OrderConfirmationModalProps) {
  // 🚀 Usiamo la funzione dinamica dal contesto per interrogare il DB dei reparti
  const { getItemDepartment } = useCart();

  if (!isOpen || !orderData) return null;

  const safeDiscount = Math.max(0, Number(orderData.discountAmount ?? 0));
  const safeNetTotal = Math.max(0, Number(orderData.totalPrice ?? 0));
  const safeGrossTotal =
    orderData.grossTotal !== undefined
      ? Math.max(0, Number(orderData.grossTotal))
      : Number((safeNetTotal + safeDiscount).toFixed(2));

  const coversCount = Math.max(0, Number(orderData.covers ?? 0));
  const safeTableFee = Math.max(0, Number(orderData.tableServiceFee ?? 0));
  const totalTableFee = Number((safeTableFee * coversCount).toFixed(2));
  const safeDeliveryFee = Math.max(0, Number(orderData.deliveryFee ?? 0));

  const showTableFeeRow = orderData.orderType === 'table' && totalTableFee > 0;
  const showDeliveryFeeRow = orderData.orderType === 'delivery' && safeDeliveryFee > 0;

  // 🕒 Calcolo dinamico del messaggio di conferma basato sulle regole del Database
  const calculateTimeRange = (timeStr: string, items: OrderItem[] = []) => {
    if (!timeStr || timeStr === 'ASAP') return 'Orario in definizione';

    // 🎯 VERIFICA DINAMICA SUL DB: Controlla se tutti gli articoli appartengono a reparti a tempo fisso
    const hasOnlyFixedTime = items.length > 0 && items.every(item => {
      const deptInfo = getItemDepartment(item);
      return deptInfo.isIgnored && Boolean(deptInfo.fixedTimeMinutes);
    });

    if (hasOnlyFixedTime) {
      const fixedMinutes = items.length > 0 ? (getItemDepartment(items[0]).fixedTimeMinutes || 1) : 1;
      return `tra ${fixedMinutes} minut${fixedMinutes === 1 ? 'o' : 'i'}`;
    }

    const [h, m] = timeStr.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return timeStr;

    const startMins = h * 60 + m;
    const endMins = startMins + 15; // 15 minuti di tempo ciclo standard per la produzione

    const endH = Math.floor(endMins / 60) % 24;
    const endM = endMins % 60;

    const endTimeStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
    return `tra le ${timeStr} e le ${endTimeStr}`;
  };

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.customModalCard}>
        <div className={styles.successIcon}>🎉</div>
        <h2 className={`${styles.customModalTitle} ${styles.confirmationTitle}`}>
          Ordine Inviato con Successo!
        </h2>
        <p className={styles.orderNumber}>ID Ordine: #{orderData.id}</p>

        {/* Box Range Orario Richiesto */}
        <div className={styles.timeRangeBox}>
          <span className={styles.timeIcon}>⏰</span>
          <div>
            <p className={styles.timeLabel}>Orario di Ritiro Previsto</p>
            <p className={styles.timeValue}>
              L'ordine sarà pronto <strong>{calculateTimeRange(orderData.pickupTime, orderData.items)}</strong>
            </p>
          </div>
        </div>

        {/* Riepilogo Articoli */}
        <div className={styles.orderDetails}>
          <h4>Riepilogo per {orderData.customerName}</h4>
          <ul className={styles.itemsList}>
            {orderData.items.map((item, index) => {
              const qty = item.quantity || 1;
              const name = item.name || 'Prodotto';
              const price = item.price || 0;
              return (
                <li key={item.id || index}>
                  <span>{qty}x {name}</span>
                  <span>€{(price * qty).toFixed(2)}</span>
                </li>
              );
            })}
          </ul>

          {showTableFeeRow && (
            <div className={styles.totalRow}>
              <span>
                Coperto ({coversCount} {coversCount === 1 ? 'persona' : 'persone'})
              </span>
              <span>€{totalTableFee.toFixed(2)}</span>
            </div>
          )}

          {showDeliveryFeeRow && (
            <div className={styles.totalRow}>
              <span>Spese di consegna</span>
              <span>€{safeDeliveryFee.toFixed(2)}</span>
            </div>
          )}

          {safeDiscount > 0 && (
            <>
              <div className={styles.totalRow}>
                <span>Parziale</span>
                <span>€{safeGrossTotal.toFixed(2)}</span>
              </div>
              <div className={styles.totalRow}>
                <span>
                  Sconto coupon{orderData.couponCode ? ` (${orderData.couponCode})` : ''}
                </span>
                <span>-€{safeDiscount.toFixed(2)}</span>
              </div>
            </>
          )}

          <div className={styles.totalRow}>
            <span>Totale Complessivo</span>
            <span>€{safeNetTotal.toFixed(2)}</span>
          </div>
        </div>

        <button onClick={onClose} className={styles.productButton} type="button">
          Perfetto, ho capito 👍
        </button>
      </div>
    </div>
  );
}