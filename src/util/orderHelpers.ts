// src/util/orderHelper.ts
import React from 'react';
import styles from '@/src/app/showOrders.module.css';

export const getStableColorForOrder = (id: string) => {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return `hsla(${h}, 70%, 25%, 0.85)`;
};

export const formatDateTime = (rawId: string, timeStr: string) => {
  const parts = rawId.split('-');
  let formattedDate = '';
  if (parts.length >= 1 && parts[0].length === 8) {
    const year = parts[0].substring(0, 4);
    const month = parts[0].substring(4, 6);
    const day = parts[0].substring(6, 8);
    formattedDate = `${day}/${month}/${year}`;
  }
  let cleanTime = timeStr || '';
  const timeParts = cleanTime.split(':');
  if (timeParts.length >= 2) cleanTime = `${timeParts[0]}:${timeParts[1]}`;
  return formattedDate && cleanTime ? `${formattedDate} ${cleanTime}` : cleanTime || formattedDate;
};

export const renderItemText = (item: any) => {
  if (typeof item === 'string') return item;
  if (item && item.formatted) return item.formatted;
  
  if (item && (item.name || item.product?.name)) {
    const productName = item.name || item.product?.name || 'Prodotto';
    const quantity = item.quantity || 1;
    let text = `${quantity}x ${productName}`;

    const rawExtras = item.selectedExtras || item.extras;
    try {
      let extras = rawExtras;
      if (typeof extras === 'string' && extras.trim() !== '') {
        if (extras.startsWith('[') || extras.startsWith('{')) {
          extras = JSON.parse(extras);
        }
      }
      
      if (Array.isArray(extras) && extras.length > 0) {
        const extraNames = extras.map((e: any) => e.name || e.title || e.label || e).join(', ');
        if (extraNames) text += ` (Extra: ${extraNames})`;
      } else if (typeof rawExtras === 'string' && rawExtras.trim() !== '') {
        text += ` (Extra: ${rawExtras})`;
      }
    } catch (e) {
      if (typeof rawExtras === 'string' && rawExtras.trim() !== '') {
        text += ` (Extra: ${rawExtras})`;
      }
    }

    if (item.notes && item.notes.trim() !== '') {
      text += ` [Note: ${item.notes}]`;
    }

    return text;
  }
  
  return 'Prodotto';
};

// 🚀 Aggiunta opzionale per centralizzare anche il badge numerico dell'ordine
export const renderOrderNumberOnly = (rawId: string) => {
  const parts = rawId.split('-');
  if (parts.length >= 3) {
    const progressivePart = parts.slice(2).join('-');
    const cleanNumber = parseInt(progressivePart, 10) || progressivePart;
    return React.createElement('span', { className: styles.orderNumberBadge }, `#${cleanNumber}`);
  }
  return React.createElement('span', { className: styles.orderNumberFallback }, `#${rawId}`);
};