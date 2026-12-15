// components/client/my-orders/ReorderButton.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useCart } from '../../../context/CartContext';
import { usePizzeria } from '../../../context/PizzeriaContext';
import { useLanguage } from '../../../context/LanguageContext';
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

export interface ReorderButtonProps {
  items: ReorderItemPayload[];
  orderMeta?: ReorderServiceMeta;
}

type NormalizedOrderType = 'delivery' | 'table' | 'counter';

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function resolveOrderType(
  rawType: string | null | undefined,
  addressVal: string,
  tableVal: string
): NormalizedOrderType {
  const normalized =
    typeof rawType === 'string' ? rawType.trim().toLowerCase() : '';
  if (
    normalized === 'delivery' ||
    normalized === 'table' ||
    normalized === 'counter'
  ) {
    return normalized;
  }
  if (addressVal) return 'delivery';
  if (tableVal) return 'table';
  return 'counter';
}

export default function ReorderButton({ items, orderMeta }: ReorderButtonProps) {
  const { addToCart, setCheckoutMeta } = useCart();
  const { menu, ingredients } = usePizzeria();
  const { t } = useLanguage();
  const [addedFeedback, setAddedFeedback] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  if (!Array.isArray(items) || items.length === 0) return null;

  const handleReorder = () => {
    const productItems = items.filter((rawItem) => !isCoverEntry(rawItem));

    productItems.forEach((rawItem, index) => {
      const productName =
        typeof rawItem?.name === 'string' && rawItem.name.trim()
          ? rawItem.name.trim()
          : t('productFallback');

      const matchedProduct = Array.isArray(menu)
        ? menu.find((p) =>
            rawItem.productId
              ? Number(p.id) === Number(rawItem.productId)
              : p.name === productName
          )
        : undefined;

      const resolvedProductId =
        toSafeNumber(matchedProduct?.id, 0) ||
        toSafeNumber(rawItem.productId, 0) ||
        index + 1;

      const resolvedPrice = Math.max(0, toSafeNumber(matchedProduct?.price, 0));
      const resolvedQuantity = Math.max(
        1,
        Math.floor(toSafeNumber(rawItem.quantity, 1) || 1)
      );

      const cleanExtras = Array.isArray(rawItem.extras)
        ? rawItem.extras
            .map((ext, extIdx): ReorderExtraPayload | null => {
              const cleanName =
                typeof ext?.name === 'string' ? ext.name.trim() : '';
              if (!cleanName) return null;

              const matchedIng = Array.isArray(ingredients)
                ? ingredients.find(
                    (ing) =>
                      (ext.id && Number(ing.id) === Number(ext.id)) ||
                      ing.name.toLowerCase() === cleanName.toLowerCase()
                  )
                : undefined;

              const resolvedExtraId =
                toSafeNumber(matchedIng?.id, 0) ||
                toSafeNumber(ext.id, 0) ||
                extIdx + 1;

              const resolvedExtraPrice = Math.max(
                0,
                toSafeNumber(matchedIng?.price ?? ext.price, 0)
              );

              return {
                id: resolvedExtraId,
                name: matchedIng?.name || cleanName,
                price: resolvedExtraPrice,
              };
            })
            .filter((entry): entry is ReorderExtraPayload => entry !== null)
        : [];

      const cleanNotes =
        typeof rawItem.notes === 'string' ? rawItem.notes.trim() : '';

      addToCart({
        productId: resolvedProductId,
        name: matchedProduct?.name || productName,
        price: resolvedPrice,
        quantity: resolvedQuantity,
        notes: cleanNotes,
        extras: cleanExtras,
      });
    });

    const addressVal =
      typeof orderMeta?.deliveryAddress === 'string'
        ? orderMeta.deliveryAddress.trim()
        : '';
    const tableVal =
      orderMeta?.tableNumber !== undefined && orderMeta?.tableNumber !== null
        ? String(orderMeta.tableNumber).trim()
        : '';
    const rawCovers = toSafeNumber(orderMeta?.covers, 0);
    const coversVal = rawCovers > 0 ? String(Math.floor(rawCovers)) : '1';

    const nextOrderType = resolveOrderType(
      orderMeta?.orderType,
      addressVal,
      tableVal
    );

    setCheckoutMeta({
      orderType: nextOrderType,
      deliveryAddress: nextOrderType === 'delivery' ? addressVal : '',
      tableNumber: nextOrderType === 'table' ? tableVal : '',
      covers: nextOrderType === 'table' ? coversVal : '1',
    });

    setAddedFeedback(true);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      setAddedFeedback(false);
      timeoutRef.current = null;
    }, 1800);
  };

  return (
    <button
      type="button"
      onClick={handleReorder}
      aria-live="polite"
      className={styles.reorderButton}
    >
      {addedFeedback ? t('reorderAddedButton') : t('reorderButton')}
    </button>
  );
}