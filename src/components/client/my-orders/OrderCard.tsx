// components/OrderCard.tsx
import React from 'react';
import styles from '../ClientHome.module.css';

interface ExtraItem {
  name?: string;
  title?: string;
  label?: string;
}

interface OrderItem {
  id?: string | number;
  quantity: number;
  product?: { name?: string };
  name?: string;
  selectedExtras?: string;
  extras?: (ExtraItem | string)[];
  notes?: string;
  unitPrice?: number;
}

interface Order {
  id: string | number;
  createdAt?: string | Date;
  status: string;
  customerName?: string;
  pickupTime?: string;
  orderType?: string;
  tableNumber?:   number | null;
  deliveryAddress?: string | null;
  items?: OrderItem[];
  totalPrice?: number;
}

interface OrderCardProps {
  order: Order;
}

export default function OrderCard({ order }: OrderCardProps) {
  if (!order) return null;

  // 🚀 Funzione per determinare etichetta, colore di sfondo e testo in base allo stato reale
  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'pending':
        return { label: 'In attesa', bg: '#eab308', color: '#000' }; // Giallo
      case 'preparing':
        return { label: 'In Preparazione', bg: '#3b82f6', color: '#fff' }; // Blu
      case 'baking':
        return { label: 'Nel Forno', bg: '#f97316', color: '#fff' }; // Arancione
      case 'ready':
        return { label: 'Pronto', bg: '#10b981', color: '#fff' }; // Verde
      case 'delivering':
        return { label: 'In Consegna', bg: '#38bdf8', color: '#000' }; // Celeste chiaro
      case 'completed':
        return { label: 'Completato', bg: '#059669', color: '#fff' }; // Verde scuro / Smeraldo
      default:
        return { label: status || 'Sconosciuto', bg: '#64748b', color: '#fff' }; // Grigio di fallback
    }
  };

  const statusConfig = getStatusConfig(order.status);

  // Funzione per formattare il testo dell'articolo (gestisce quantità, nome, extra e note)
  const renderItemText = (item: OrderItem) => {
    let text = `${item.quantity}x ${item.product?.name || item.name || 'Prodotto'}`;

    // Gestione degli extra salvati come 'selectedExtras'
    if (item.selectedExtras && typeof item.selectedExtras === 'string' && item.selectedExtras.trim() !== '') {
      text += ` (Extra: ${item.selectedExtras})`;
    } else if (Array.isArray(item.extras) && item.extras.length > 0) {
      const extraNames = item.extras.map((e) => {
        if (typeof e === 'string') return e;
        return e.name || e.title || e.label || '';
      }).filter(Boolean).join(', ');

      if (extraNames) {
        text += ` (Extra: ${extraNames})`;
      }
    }

    // Gestione delle note dell'articolo
    if (item.notes && item.notes.trim() !== '') {
      text += ` [Note: ${item.notes}]`;
    }

    return text;
  };

  return (
    <div className={styles.categoryCard}>
      {/* Intestazione della card ordine */}
      <div className={styles.categoryHeader}>
        <div>
          <h3 className={styles.categoryTitle}>Ordine #{order.id}</h3>
          <span className={styles.orderDateText}>
            Data: {order.createdAt ? new Date(order.createdAt).toLocaleString('it-IT') : ''}
          </span>
        </div>
        <div>
          {/* 🚀 Badge Dinamico basato sul vero stato dell'ordine */}
          <span 
            className={styles.statusBadge}
            style={{ 
              backgroundColor: statusConfig.bg,
              color: statusConfig.color
            }}
          >
            {statusConfig.label}
          </span>
        </div>
      </div>

      {/* Corpo della card ordine */}
      <div className={styles.orderCardBody}>
        <div className={styles.orderDetailsGroup}>
          <p className={styles.marginZero}><strong>Cliente:</strong> {order.customerName}</p>
          <p className={styles.marginZero}><strong>Orario Ritiro/Consegna:</strong> {order.pickupTime}</p>
          
          {/* Dettagli specifici per tipo di servizio */}
          {order.orderType === 'table' && (
            <p className={styles.orderServiceType}>📍 <strong>Servizio al Tavolo</strong> (Tavolo #{order.tableNumber || 'N/D'})</p>
          )}
          {order.orderType === 'delivery' && (
            <p className={styles.orderServiceType}>🏠 <strong>Consegna a Indirizzo:</strong> {order.deliveryAddress || 'Non specificato'}</p>
          )}
        </div>

        <div className={styles.cartItemCard}>
          <h4 className={styles.orderProductsTitle}>Prodotti ordinati:</h4>
          <div className={styles.orderItemsColumn}>
            {Array.isArray(order.items) && order.items.map((item, idx) => {
              return (
                <div key={item.id || idx} className={styles.orderItemRow}>
                  <span className={styles.orderItemText}>
                    • {renderItemText(item)}
                  </span>
                  <span className={`${styles.productPrice} ${styles.orderItemPriceSpacing}`}>
                    €{(Number(item.unitPrice || 0) * Number(item.quantity || 1)).toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
          
          <div className={`${styles.cartTotalRow} ${styles.orderTotalDivider}`}>
            <span className={styles.cartTotalLabel}>Totale Ordine:</span>
            <span className={styles.cartTotalValue}>€{Number(order.totalPrice || 0).toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}