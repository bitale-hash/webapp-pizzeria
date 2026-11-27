// components/client/CartModal.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useCart } from '../../context/CartContext';
import styles from './Cart.module.css';
import OrderConfirmationModal from './OrderConfirmationModal';
import CartErrorBanner from './sub-components/CartErrorBanner';
import CartItemList from './sub-components/CartItemList';
import CartCouponBox, { type AppliedCoupon } from './sub-components/CartCouponBox';
import CartFooter from './sub-components/CartFooter';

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

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  extras: ExtraItem[];
  ingredients?: IngredientItem[];
}

interface CalendarException {
  date: string;
  isClosed: boolean;
  reason?: string;
  hasLunch?: boolean;
  lunchOpen?: string;
  lunchClose?: string;
  hasDinner?: boolean;
  dinnerOpen?: string;
  dinnerClose?: string;
}

interface UserProfile {
  name?: string;
  email?: string;
}

interface OrderMeta {
  orderType: string;
  tableNumber: string | null;
  deliveryAddress: string | null;
  covers: number | null;
  couponCode?: string | null;
}

interface ConfirmedOrderData {
  id: string | number;
  customerName: string;
  pickupTime: string;
  totalPrice: number;
  grossTotal?: number;
  discountAmount?: number;
  couponCode?: string | null;
  tableServiceFee?: number;
  deliveryFee?: number;
  orderType: string;
  tableNumber: string | null;
  deliveryAddress: string | null;
  covers: number | null;
  items: CartItem[];
}

interface Props {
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
}: Props) {
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderType, setOrderType] = useState('counter');
  const [calendarExceptions, setCalendarExceptions] = useState<CalendarException[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [orderFees, setOrderFees] = useState({
    tableServiceFee: 1.5,
    deliveryFee: 2.5,
  });

  const [additionalInfo, setAdditionalInfo] = useState({
    tableNumber: '',
    deliveryAddress: '',
    covers: '1',
  });

  const handleInfoChange = (field: string, value: string) => {
    setAdditionalInfo((prev) => ({ ...prev, [field]: value }));
  };

  const { getItemDepartment, cartError, setCartError, calculateFinalTotal, checkoutMeta } = useCart();
  const [displayTotal, setDisplayTotal] = useState(totalPrice);

  useEffect(() => {
    if (isOpen) {
      setOrderType(checkoutMeta.orderType || 'counter');
      setAdditionalInfo({
        tableNumber: checkoutMeta.tableNumber || '',
        deliveryAddress: checkoutMeta.deliveryAddress || '',
        covers: checkoutMeta.covers || '1',
      });
      setAppliedCoupon(null);

      fetch('/api/calendar')
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setCalendarExceptions(data.exceptions || []);
          }
        })
        .catch((err) => console.error('Errore caricamento eccezioni calendario:', err));

      fetch('/api/settings')
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.settings?.order_types_config) {
            try {
              const parsed = JSON.parse(data.settings.order_types_config);
              setOrderFees({
                tableServiceFee: Number(parsed.tableServiceFee) || 0,
                deliveryFee: Number(parsed.deliveryFee) || 0,
              });
            } catch (e) {
              console.error('Errore parsing order_types_config:', e);
            }
          }
        })
        .catch((err) => console.error('Errore caricamento tariffe ordine:', err));
    }
  }, [isOpen, checkoutMeta]);

  useEffect(() => {
    const updateDisplayTotal = async () => {
      const coversNum = parseInt(additionalInfo.covers, 10) || 1;
      const computed = await calculateFinalTotal(orderType, coversNum);
      setDisplayTotal(Number(Math.max(0, computed).toFixed(2)));
    };
    updateDisplayTotal();
  }, [totalPrice, orderType, additionalInfo.covers, calculateFinalTotal]);

  const hasOnlyFixedTime =
    cart.length > 0 &&
    cart.every((item) => {
      const deptInfo = getItemDepartment(item);
      return deptInfo.isIgnored && Boolean(deptInfo.fixedTimeMinutes);
    });

  const fixedMinutes =
    hasOnlyFixedTime && cart.length > 0 ? getItemDepartment(cart[0]).fixedTimeMinutes || 1 : 1;

  if (!isOpen) return null;

  const grossTotal = Number(Math.max(0, displayTotal).toFixed(2));
  const discountAmount = appliedCoupon
    ? Number(
        Math.min(grossTotal, Math.max(0, Number(appliedCoupon.discountAmount || 0))).toFixed(2)
      )
    : 0;
  const finalPayableTotal = Number(Math.max(0, grossTotal - discountAmount).toFixed(2));

  const validateCalendarAndSchedule = (timeStr: string) => {
    const now = new Date();
    const localDateOnly = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const exception = calendarExceptions.find((ex) => {
      if (!ex.date) return false;
      const exDateOnly = ex.date.toString().split('T')[0];
      return exDateOnly === localDateOnly;
    });

    if (exception) {
      if (exception.isClosed) {
        return {
          isValid: false,
          error: exception.reason
            ? `Chiuso straordinariamente: ${exception.reason}`
            : 'Il locale è chiuso in questa data (Chiusura straordinaria).',
        };
      }

      if (timeStr && timeStr !== 'ASAP') {
        const parseTimeToMinutes = (t: string) => {
          if (!t) return 0;
          let timeString = t.trim().toUpperCase();
          const isPM = timeString.includes('PM');
          const isAM = timeString.includes('AM');

          timeString = timeString.replace('AM', '').replace('PM', '').trim();
          const parts = timeString.split(':').map(Number);
          let h = isNaN(parts[0]) ? 0 : parts[0];
          const m = isNaN(parts[1]) ? 0 : parts[1];

          if (isPM && h < 12) h += 12;
          if (isAM && h === 12) h = 0;

          return h * 60 + m;
        };

        const targetMins = parseTimeToMinutes(timeStr);

        let inRange = false;
        if (exception.hasLunch && exception.lunchOpen && exception.lunchClose) {
          if (
            targetMins >= parseTimeToMinutes(exception.lunchOpen) &&
            targetMins <= parseTimeToMinutes(exception.lunchClose)
          ) {
            inRange = true;
          }
        }
        if (exception.hasDinner && exception.dinnerOpen && exception.dinnerClose) {
          if (
            targetMins >= parseTimeToMinutes(exception.dinnerOpen) &&
            targetMins <= parseTimeToMinutes(exception.dinnerClose)
          ) {
            inRange = true;
          }
        }

        if (!inRange) {
          return {
            isValid: false,
            error: 'Orario selezionato fuori dalla fascia di apertura straordinaria prevista.',
          };
        }
      }
    }

    return { isValid: true };
  };

  const handleOrderSubmit = async () => {
    if (!user || isSubmitting) return;
    setIsSubmitting(true);
    setCartError(null);

    if (orderType === 'table') {
      const tableNum = parseInt(additionalInfo.tableNumber, 10);
      if (!additionalInfo.tableNumber || isNaN(tableNum) || tableNum <= 0) {
        setCartError('Inserisci un numero di tavolo valido.');
        setIsSubmitting(false);
        return;
      }
    } else if (orderType === 'delivery') {
      if (!additionalInfo.deliveryAddress || additionalInfo.deliveryAddress.trim() === '') {
        setCartError('Inserisci un indirizzo di consegna valido.');
        setIsSubmitting(false);
        return;
      }
    }

    try {
      const finalSlot =
        pickupTime || (availablePickupSlots.length > 0 ? availablePickupSlots[0] : '19:00');
      const calendarCheck = validateCalendarAndSchedule(finalSlot);

      if (!calendarCheck.isValid) {
        setCartError(calendarCheck.error || 'Il locale è chiuso in questa data.');
        setIsSubmitting(false);
        return;
      }

      const orderMeta: OrderMeta = {
        orderType,
        tableNumber: orderType === 'table' ? additionalInfo.tableNumber : null,
        deliveryAddress: orderType === 'delivery' ? additionalInfo.deliveryAddress : null,
        covers: orderType === 'table' ? parseInt(additionalInfo.covers, 10) || 1 : null,
        couponCode: appliedCoupon?.code ?? null,
      };

      const customerName = user.name || 'Cliente';
      const result = await sendOrder(customerName, finalSlot, orderMeta);

      if (!result) return;

      if (typeof result === 'string' && result.startsWith('ERRORE:')) {
        setCartError(result.replace('ERRORE:', '').trim());
        return;
      }

      setAppliedCoupon(null);
      setConfirmedOrder({
        id: result,
        customerName,
        pickupTime: finalSlot,
        totalPrice: finalPayableTotal,
        grossTotal,
        discountAmount,
        couponCode: appliedCoupon?.code ?? null,
        tableServiceFee: orderFees.tableServiceFee,
        deliveryFee: orderFees.deliveryFee,
        orderType,
        tableNumber: orderMeta.tableNumber,
        deliveryAddress: orderMeta.deliveryAddress,
        covers: orderMeta.covers,
        items: [...cart],
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className={styles.modalOverlay}>
        <div className={styles.customModalCard}>
          <div className={styles.customModalHeader}>
            <h2 className={styles.customModalTitle}>🛒 Il Tuo Carrello</h2>
            <button type="button" onClick={onClose} className={styles.customCloseButton}>
              ✕
            </button>
          </div>

          <CartErrorBanner cartError={cartError} onClearError={() => setCartError(null)} />

          <CartItemList
            cart={cart}
            updateQuantity={updateQuantity}
            removeFromCart={removeFromCart}
          />

          {cart.length > 0 && (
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
                availablePickupSlots={availablePickupSlots}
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
        onClose={() => {
          setConfirmedOrder(null);
          onClose();
        }}
        orderData={confirmedOrder}
      />
    </>
  );
}