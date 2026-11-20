// components/client/my-orders/ReorderButton.tsx
'use client';

import React, { useState } from 'react';
import { useCart } from '../../../context/CartContext';
import { usePizzeria } from '../../../context/PizzeriaContext';
import { isCoverEntry } from '../../../util/coverUtils';
import styles from './MyOrders.module.css';

export interface ReorderExtraPayload {
  id: number;
  name: string;
  price: number;
}

export interface ReorderItemPayload {
  productId?: number;
  name: string;
  quantity: number;
  notes?: string;
  extras?: ReorderExtraPayload[];
}

export interface ReorderServiceMeta {
  orderType?: string | null;
  tableNumber?: string | number | null;
  deliveryAddress?: string | null;
  covers?: number | string | null;
}

interface ReorderButtonProps {
  items: ReorderItemPayload[];
  orderMeta?: ReorderServiceMeta;
}

export default function ReorderButton({ items, orderMeta }: ReorderButtonProps) {
  const { addToCart, setCheckoutMeta } = useCart();
  const { menu, ingredients } = usePizzeria();
  const [addedFeedback, setAddedFeedback] = useState(false);

  const handleReorder = () => {
    if (!Array.isArray(items) || items.length === 0) return;

    const productItems = items.filter((rawItem) => !isCoverEntry(rawItem));

    productItems.forEach((rawItem, index) => {
      const productName = String(rawItem.name || 'Prodotto').trim();
      const matchedProduct = Array.isArray(menu)
        ? menu.find((p) =>
            rawItem.productId ? Number(p.id) === Number(rawItem.productId) : p.name === productName
          )
        : undefined;

      const resolvedProductId = Number(matchedProduct?.id ?? rawItem.productId ?? index + 1);
      const resolvedPrice = Number(matchedProduct?.price ?? 0);
      const resolvedQuantity = Math.max(1, Number(rawItem.quantity) || 1);

      const cleanExtras = Array.isArray(rawItem.extras)
        ? rawItem.extras
            .map((ext, extIdx): ReorderExtraPayload | null => {
              const cleanName = String(ext.name || '').trim();
              if (!cleanName) return null;

              const matchedIng = Array.isArray(ingredients)
                ? ingredients.find(
                    (ing) =>
                      (ext.id && Number(ing.id) === Number(ext.id)) ||
                      ing.name.toLowerCase() === cleanName.toLowerCase()
                  )
                : undefined;

              return {
                id: Number(matchedIng?.id ?? ext.id) || extIdx + 1,
                name: matchedIng?.name || cleanName,
                price: Number(matchedIng?.price ?? ext.price ?? 0) || 0,
              };
            })
            .filter((entry): entry is ReorderExtraPayload => entry !== null)
        : [];

      const cleanNotes = typeof rawItem.notes === 'string' ? rawItem.notes.trim() : '';

      addToCart({
        productId: resolvedProductId,
        name: matchedProduct?.name || productName,
        price: resolvedPrice,
        quantity: resolvedQuantity,
        notes: cleanNotes,
        extras: cleanExtras,
      });
    });

    const addressVal = orderMeta?.deliveryAddress ? String(orderMeta.deliveryAddress).trim() : '';
    const tableVal = orderMeta?.tableNumber ? String(orderMeta.tableNumber).trim() : '';
    const coversVal =
      orderMeta?.covers && Number(orderMeta.covers) > 0 ? String(Number(orderMeta.covers)) : '1';

    let nextOrderType = (orderMeta?.orderType || '').trim().toLowerCase();
    if (!nextOrderType) {
      if (addressVal) nextOrderType = 'delivery';
      else if (tableVal) nextOrderType = 'table';
      else nextOrderType = 'counter';
    }

    setCheckoutMeta({
      orderType: nextOrderType,
      deliveryAddress: nextOrderType === 'delivery' ? addressVal : '',
      tableNumber: nextOrderType === 'table' ? tableVal : '',
      covers: nextOrderType === 'table' ? coversVal : '1',
    });

    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  if (!items || items.length === 0) return null;

  return (
    <button
      type="button"
      onClick={handleReorder}
      className={styles.reorderButton}
    >
      {addedFeedback ? '✅ Aggiunto al Carrello' : '🛒 Riordina nel Carrello'}
    </button>
  );
}