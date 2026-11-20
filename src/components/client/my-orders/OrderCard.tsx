// components/client/my-orders/OrderCard.tsx
import React from 'react';
import styles from './MyOrders.module.css';
import ReorderButton, {
  type ReorderExtraPayload,
  type ReorderItemPayload,
  type ReorderServiceMeta,
} from './ReorderButton';

export type ReorderExtra = ReorderExtraPayload;
export type ReorderOrderMeta = ReorderServiceMeta;

export interface ReorderItemData extends Omit<ReorderItemPayload, 'extras'> {
  id?: string | number;
  price?: number;
  product?: { id?: number; name?: string | null; price?: unknown } | null;
  extras?: (ReorderExtraPayload | string)[];
  selectedExtras?: string | ReorderExtra[];
  unitPrice?: number;
  formatted?: string;
}

interface Order {
  id: string | number;
  createdAt?: string | Date;
  status: string;
  customerName?: string;
  pickupTime?: string;
  orderType?: string | null;
  tableNumber?: number | string | null;
  deliveryAddress?: string | null;
  covers?: number | null;
  orderMeta?: ReorderOrderMeta;
  items?: ReorderItemData[];
  totalPrice?: number;
}

interface OrderCardProps {
  order: Order;
}

function extractExtrasList(item: ReorderItemData): ReorderExtra[] {
  const rawList: unknown[] = [];

  if (Array.isArray(item.extras)) {
    rawList.push(...item.extras);
  } else if (Array.isArray(item.selectedExtras)) {
    rawList.push(...item.selectedExtras);
  } else if (typeof item.selectedExtras === 'string' && item.selectedExtras.trim() !== '') {
    rawList.push(...item.selectedExtras.split(','));
  }

  return rawList
    .map((entry, idx): ReorderExtra | null => {
      if (typeof entry === 'string') {
        const clean = entry.replace(/⚠️/g, '').trim();
        return clean ? { id: idx + 1, name: clean, price: 0 } : null;
      }

      if (entry && typeof entry === 'object') {
        const obj = entry as {
          id?: unknown;
          name?: unknown;
          title?: unknown;
          label?: unknown;
          price?: unknown;
        };
        const rawLabel = obj.name ?? obj.title ?? obj.label ?? '';
        const clean = String(rawLabel).replace(/⚠️/g, '').trim();
        if (!clean) return null;

        const parsedId = Number(obj.id);
        return {
          id: Number.isFinite(parsedId) && parsedId > 0 ? parsedId : idx + 1,
          name: clean,
          price: Number(obj.price) || 0,
        };
      }

      return null;
    })
    .filter((entry): entry is ReorderExtra => entry !== null);
}

export default function OrderCard({ order }: OrderCardProps) {
  if (!order) return null;

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'pending':
        return { label: 'In attesa', badgeClass: styles.statusPending };
      case 'preparing':
        return { label: 'In Preparazione', badgeClass: styles.statusPreparing };
      case 'baking':
        return { label: 'Nel Forno', badgeClass: styles.statusBaking };
      case 'ready':
        return { label: 'Pronto', badgeClass: styles.statusReady };
      case 'delivering':
        return { label: 'In Consegna', badgeClass: styles.statusDelivering };
      case 'completed':
        return { label: 'Completato', badgeClass: styles.statusCompleted };
      default:
        return { label: status || 'Sconosciuto', badgeClass: styles.statusDefault };
    }
  };

  const statusConfig = getStatusConfig(order.status);
  const safeItems = Array.isArray(order.items) ? order.items : [];

  const itemsPayloadForCart: ReorderItemPayload[] = safeItems.map((item, idx) => ({
    productId: Number(item.productId ?? item.product?.id ?? item.id) || idx + 1,
    name: item.product?.name || item.name || 'Prodotto',
    quantity: Math.max(1, Number(item.quantity) || 1),
    extras: extractExtrasList(item).map((ext) => ({
      id: ext.id,
      name: ext.name,
      price: ext.price,
    })),
    notes: typeof item.notes === 'string' ? item.notes.trim() : '',
  }));

  const serviceMetaForCart: ReorderServiceMeta = order.orderMeta ?? {
    orderType: order.orderType ?? 'counter',
    tableNumber: order.tableNumber ?? null,
    deliveryAddress: order.deliveryAddress ?? null,
    covers: order.covers ?? null,
  };

  const coversCount = Number(order.covers) || 0;
  const itemsSubtotal = safeItems.reduce((acc, item) => {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const unit = Number(item.unitPrice ?? item.price ?? 0) || 0;
    return acc + unit * qty;
  }, 0);
  const totalOrderPrice = Number(order.totalPrice ?? itemsSubtotal) || 0;
  const coverDifference = totalOrderPrice - itemsSubtotal;
  const hasCoverCharge = coversCount > 0 || (order.orderType === 'table' && coverDifference > 0.009);

  return (
    <div className={styles.categoryCard}>
      <div className={styles.categoryHeader}>
        <div>
          <h3 className={styles.categoryTitle}>Ordine #{order.id}</h3>
          <span className={styles.orderDateText}>
            Data: {order.createdAt ? new Date(order.createdAt).toLocaleString('it-IT') : ''}
          </span>
        </div>

        <div className={styles.orderStatusActionsGroup}>
          <span className={`${styles.statusBadge} ${statusConfig.badgeClass}`}>
            {statusConfig.label}
          </span>
          <ReorderButton items={itemsPayloadForCart} orderMeta={serviceMetaForCart} />
        </div>
      </div>

      <div className={styles.orderCardBody}>
        <div className={styles.orderDetailsGroup}>
          <p className={styles.marginZero}>
            <strong>Cliente:</strong> {order.customerName}
          </p>
          <p className={styles.marginZero}>
            <strong>Orario Ritiro/Consegna:</strong> {order.pickupTime}
          </p>

          {order.orderType === 'table' && (
            <p className={styles.orderServiceType}>
              📍 <strong>Servizio al Tavolo</strong> (Tavolo #{order.tableNumber || 'N/D'})
            </p>
          )}
          {order.orderType === 'delivery' && (
            <p className={styles.orderServiceType}>
              🏠 <strong>Consegna a Indirizzo:</strong> {order.deliveryAddress || 'Non specificato'}
            </p>
          )}
        </div>

        <div className={styles.cartItemCard}>
          <h4 className={styles.orderProductsTitle}>Prodotti ordinati:</h4>
          <div className={styles.orderItemsColumn}>
            {safeItems.map((item, idx) => {
              const qty = Math.max(1, Number(item.quantity) || 1);
              const unit = Number(item.unitPrice ?? item.price ?? 0) || 0;
              const lineTotal = unit * qty;
              const extras = extractExtrasList(item);
              const productName = item.product?.name || item.name || 'Prodotto';

              return (
                <div key={item.id || idx} className={styles.orderItemRow}>
                  <div className={styles.orderItemContentCol}>
                    <span className={styles.orderItemText}>
                      - {qty}x {productName}
                    </span>
                    {extras.length > 0 && (
                      <span className={styles.orderItemExtrasHighlight}>
                        Ingredienti extra: {extras.map((e) => e.name).join(', ')}
                      </span>
                    )}
                    {item.notes && item.notes.trim() !== '' && (
                      <span className={styles.orderItemNotesText}>
                        Note: {item.notes.trim()}
                      </span>
                    )}
                  </div>
                  <span className={`${styles.productPrice} ${styles.orderItemPriceSpacing}`}>
                    €{lineTotal.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>

          {hasCoverCharge && (
            <div className={styles.orderCoverRow}>
              <span className={styles.orderCoverLabel}>
                🪑 Coperto ({coversCount > 0 ? `${coversCount} ${coversCount === 1 ? 'persona' : 'persone'}` : 'Servizio al tavolo'})
              </span>
              {coverDifference > 0.009 && (
                <span className={styles.orderCoverAmount}>
                  €{coverDifference.toFixed(2)}
                </span>
              )}
            </div>
          )}

          <div className={`${styles.cartTotalRow} ${styles.orderTotalDivider}`}>
            <span className={styles.cartTotalLabel}>Totale Ordine:</span>
            <span className={styles.cartTotalValue}>€{totalOrderPrice.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}