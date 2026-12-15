//src/components/client/my-orders/MyOrdersClientView.tsx

'use client';

import React from 'react';
import { useLanguage } from '../../../context/LanguageContext';
import OrderCard, { type OrderRecord } from './OrderCard';
import styles from '../../../app/client/my-orders/MyOrdersPage.module.css';

interface MyOrdersClientViewProps {
  isAuthenticated: boolean;
  orders: OrderRecord[];
}

export default function MyOrdersClientView({
  isAuthenticated,
  orders,
}: MyOrdersClientViewProps) {
  const { t } = useLanguage();

  if (!isAuthenticated) {
    return (
      <div className="container">
        <div className={styles.headerFlex}>
          <div>
            <h1 className={styles.title}>{t('myOrdersTitle')}</h1>
            <p className={styles.subtitle}>{t('myOrdersSubtitle')}</p>
          </div>
        </div>

        <div className={`${styles.categoryCard} ${styles.emptyCardContainer}`}>
          <p className={styles.cartEmptyText}>{t('myOrdersLoginRequired')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className={styles.headerFlex}>
        <div>
          <h1 className={styles.title}>{t('myOrdersTitle')}</h1>
          <p className={styles.subtitle}>{t('myOrdersSubtitle')}</p>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className={`${styles.categoryCard} ${styles.emptyCardContainer}`}>
          <p className={styles.cartEmptyText}>{t('myOrdersEmpty')}</p>
        </div>
      ) : (
        <div className={styles.categoriesContainer}>
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
}