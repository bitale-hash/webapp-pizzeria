// components/client/CartModal.tsx
'use client';

import React, { useEffect, useId } from 'react';
import styles from './Cart.module.css';
import OrderConfirmationModal from './OrderConfirmationModal';
import CartErrorBanner from './sub-components/CartErrorBanner';
import CartItemList from './sub-components/CartItemList';
import CartCouponBox from './sub-components/CartCouponBox';
import CartFooter from './sub-components/CartFooter';
import CartModalHeader from './sub-components/CartModalHeader';
import {
  useCartModalLogic,
  type ExtraItem,
  type IngredientItem,
  type CartItem,
  type UserProfile,
  type OrderMeta,
} from '../../hooks/useCartModalLogic';

export type { ExtraItem, IngredientItem, CartItem, UserProfile, OrderMeta };

export interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  updateQuantity: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  totalPrice: number;
  pickupTime: string;
  setPickupTime: (v: string) => void;
  availablePickupSlots: string[];
  user: UserProfile | null;
  sendOrder: (
    customerName: string,
    pickupTime?: string,
    orderMeta?: OrderMeta
  ) => Promise<string | number | null | undefined>;
}

export default function CartModal({
  isOpen,
  onClose,
  cart,
  updateQuantity,
  removeFromCart,
  totalPrice,
  pickupTime,
  setPickupTime,
  availablePickupSlots,
  user,
  sendOrder,
}: CartModalProps) {
  const titleId = useId();

  const {
    safeCart,
    safeSlots,
    cartError,
    clearCartError,
    confirmedOrder,
    isSubmitting,
    orderType,
    setOrderType,
    appliedCoupon,
    setAppliedCoupon,
    orderFees,
    additionalInfo,
    handleInfoChange,
    hasOnlyFixedTime,
    fixedMinutes,
    grossTotal,
    discountAmount,
    finalPayableTotal,
    handleOrderSubmit,
    closeConfirmationAndModal,
  } = useCartModalLogic({
    isOpen,
    onClose,
    cart,
    totalPrice,
    pickupTime,
    availablePickupSlots,
    user,
    sendOrder,
  });

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting && !confirmedOrder) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, confirmedOrder, onClose]);

  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !isSubmitting) {
      onClose();
    }
  };

  return (
    <>
      <div
        className={styles.modalOverlay}
        onClick={handleBackdropClick}
        role="presentation"
      >
        <div
          className={styles.customModalCard}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <CartModalHeader
            titleId={titleId}
            isSubmitting={isSubmitting}
            onClose={onClose}
          />

          <CartErrorBanner
            cartError={cartError}
            onClearError={clearCartError}
          />

          <CartItemList
            cart={safeCart}
            updateQuantity={updateQuantity}
            removeFromCart={removeFromCart}
          />

          {safeCart.length > 0 && (
            <>
              <CartCouponBox
                orderSubtotal={totalPrice}
                appliedCoupon={appliedCoupon}
                onApplyCoupon={setAppliedCoupon}
                disabled={isSubmitting}
              />

              <CartFooter
                displayTotal={finalPayableTotal}
                grossTotal={grossTotal}
                discountAmount={discountAmount}
                appliedCouponCode={appliedCoupon?.code ?? null}
                tableServiceFee={orderFees.tableServiceFee}
                deliveryFee={orderFees.deliveryFee}
                orderType={orderType}
                setOrderType={setOrderType}
                additionalInfo={additionalInfo}
                handleInfoChange={handleInfoChange}
                hasOnlyFixedTime={hasOnlyFixedTime}
                fixedMinutes={fixedMinutes}
                pickupTime={pickupTime}
                setPickupTime={setPickupTime}
                availablePickupSlots={safeSlots}
                user={user}
                isSubmitting={isSubmitting}
                onClose={onClose}
                onSubmitOrder={handleOrderSubmit}
              />
            </>
          )}
        </div>
      </div>

      <OrderConfirmationModal
        isOpen={Boolean(confirmedOrder)}
        onClose={closeConfirmationAndModal}
        orderData={confirmedOrder}
      />
    </>
  );
}