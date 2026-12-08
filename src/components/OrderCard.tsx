// src/components/OrderCard.tsx
import React from 'react';
import styles from './OrderCard.module.css';

export interface OrderItem {
  id?: number | string;
  name?: string;
  quantity?: number;
  [key: string]: unknown;
}

export interface Order {
  id: string;
  status:
    | 'pending'
    | 'preparing'
    | 'baking'
    | 'ready'
    | 'delivering'
    | 'delivered'
    | string;
  time: string;
  pickupTime?: string;
  customerName: string;
  orderType?: 'table' | 'delivery' | 'counter' | 'pickup' | string;
  tableNumber?: string | number | null;
  covers?: number | null;
  deliveryAddress?: string | null;
  delivery_address?: string | null;
  items: OrderItem[];
  totalPrice?: number;
}

interface Props {
  order: Order;
  isHistory?: boolean;
  role?: 'pizzaiolo' | 'corriere' | 'cameriere';
  getStableColorForOrder?: (id: string) => string;
  renderOrderNumberOnly: (rawId: string) => React.ReactNode;
  formatDateTime: (rawId: string, timeStr: string) => string;
  renderItemText: (item: OrderItem) => string;
  onAdvanceClick?: (id: string, status: string) => void;
  onRevertClick?: (id: string) => void;
}

export default function OrderCard({
  order,
  isHistory = false,
  role = 'pizzaiolo',
  getStableColorForOrder,
  renderOrderNumberOnly,
  formatDateTime,
  renderItemText,
  onAdvanceClick,
  onRevertClick,
}: Props) {
  const isPreparing =
    order.status === 'preparing' || order.status === 'baking';
  const cardBg =
    !isHistory && isPreparing && getStableColorForOrder
      ? getStableColorForOrder(order.id)
      : undefined;

  const cardStyle = cardBg
    ? ({ '--dynamic-bg': cardBg } as React.CSSProperties)
    : undefined;

  const getStatusLabel = () => {
    switch (order.status) {
      case 'pending':
        return '🔴 In Attesa';
      case 'preparing':
        return '🟡 In Preparazione';
      case 'baking':
        return '🟠 Nel Forno';
      case 'ready':
        return '🟢 Pronto';
      case 'delivering':
        return '🛵 In Viaggio';
      case 'delivered':
        return '✅ Consegnato / Servito';
      default:
        return order.status;
    }
  };

  const getButtonText = () => {
    if (role === 'pizzaiolo') {
      if (order.status === 'pending') return 'Inizia Preparazione 🟡';
      if (order.status === 'preparing') return 'Inforna 🟠';
      return 'Segna Pronto 🟢';
    }
    if (role === 'corriere') {
      if (order.status === 'ready') return '🚀 Prendi in Carico / Parti';
      if (order.status === 'delivering') return '✅ Segna come Consegnato';
    }
    if (role === 'cameriere') {
      return '✅ Servito al Tavolo';
    }
    return 'Avanza';
  };

  let advanceButtonModifier = '';
  if (role === 'corriere' && order.status === 'ready') {
    advanceButtonModifier = styles.buttonCourierReady;
  } else if (role === 'cameriere') {
    advanceButtonModifier = styles.buttonWaiter;
  }

  const safeItems = Array.isArray(order.items) ? order.items : [];
  const hasValidPrice =
    typeof order.totalPrice === 'number' && Number.isFinite(order.totalPrice);

  return (
    <div
      className={`${styles.card} ${
        !isHistory && isPreparing ? styles.cardActiveState : ''
      } ${isHistory ? styles.cardCompleted : ''}`}
      style={cardStyle}
    >
      <div>
        <div className={styles.cardHeaderTop}>
          <div className={styles.cardIdSection}>
            <span className={styles.cardOrderLabel}>ORDINE</span>
            {renderOrderNumberOnly(order.id)}
          </div>

          <div className={styles.cardMetaSection}>
            <span className={styles.cardCreatedAt}>
              Creato:{' '}
              <strong className={styles.whiteText}>
                {formatDateTime(order.id, order.time)}
              </strong>
            </span>

            {order.pickupTime && (
              <div className={styles.pickupRow}>
                <span
                  className={
                    isHistory ? styles.pickupBadgeCompleted : styles.pickupBadge
                  }
                >
                  🕒 Ritiro: {order.pickupTime}
                </span>
              </div>
            )}
          </div>
        </div>

        <p className={styles.customer}>
          Cliente: <strong>{order.customerName}</strong>
        </p>

        <div className={styles.orderTypeInfo}>
          {order.orderType === 'table' && (
            <span>
              📍 <strong>Servizio al Tavolo</strong> (Tavolo #
              {order.tableNumber || 'N/D'}
              {order.covers ? ` • ${order.covers} coperti` : ''})
            </span>
          )}
          {order.orderType === 'delivery' && (
            <span>
              🏠 <strong>Consegna a Indirizzo</strong>:{' '}
              {order.deliveryAddress ||
                order.delivery_address ||
                'Indirizzo non specificato'}
            </span>
          )}
          {(!order.orderType ||
            order.orderType === 'counter' ||
            order.orderType === 'pickup') && (
            <span>🛍️ <strong>Ritiro alla Cassa / Locale</strong></span>
          )}
        </div>

        <div className={styles.itemsBox}>
          <ul className={styles.itemsList}>
            {safeItems.map((item: OrderItem, idx: number) => (
              <li
                key={item.id !== undefined ? `${item.id}-${idx}` : idx}
                className={`${styles.itemLine} ${
                  isHistory ? styles.itemHistoryLine : styles.itemNormal
                }`}
              >
                - {renderItemText(item)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {isHistory ? (
        <div className={styles.historyCardFooter}>
          <span className={styles.completedLabelText}>
            🟢 Completato e Consegnato
          </span>
          {hasValidPrice && (
            <span className={styles.historyPrice}>
              € {Number(order.totalPrice).toFixed(2)}
            </span>
          )}
        </div>
      ) : (
        <div className={styles.footerCard}>
          <div className={styles.status}>
            Stato: <span className={styles.statusBold}>{getStatusLabel()}</span>
          </div>

          <div className={styles.cardActionRow}>
            {onRevertClick &&
              ((role === 'pizzaiolo' && order.status === 'preparing') ||
                (role === 'corriere' && order.status === 'delivering')) && (
                <button
                  type="button"
                  onClick={() => onRevertClick(order.id)}
                  className={styles.revertButton}
                  title="Ripristina allo stato precedente"
                >
                  ↩️
                </button>
              )}

            {onAdvanceClick && (
              <button
                type="button"
                onClick={() => onAdvanceClick(order.id, order.status)}
                className={`${styles.button} ${advanceButtonModifier}`}
              >
                {getButtonText()}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}