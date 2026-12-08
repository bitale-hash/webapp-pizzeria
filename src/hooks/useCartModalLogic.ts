//src/hooks/useCartModalLogic.ts
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useCart } from '../context/CartContext';
import type { AppliedCoupon } from '../components/client/sub-components/CartCouponBox';
import {
  validateCalendarAndSchedule,
  type CalendarException,
} from '../components/client/sub-components/cartScheduleValidation';

export interface ExtraItem {
  id?: number | string;
  name: string;
  price: number;
}

export interface IngredientItem {
  id: number | string;
  name: string;
  isSpecial?: boolean;
}

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  extras: ExtraItem[];
  ingredients?: IngredientItem[];
}

export interface UserProfile {
  name?: string;
  email?: string;
}

export interface OrderMeta {
  orderType: string;
  tableNumber: string | null;
  deliveryAddress: string | null;
  covers: number | null;
  couponCode?: string | null;
}

export interface ConfirmedOrderData {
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

interface UseCartModalLogicParams {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  totalPrice: number;
  pickupTime: string;
  availablePickupSlots: string[];
  user: UserProfile | null;
  sendOrder: (
    customerName: string,
    pickupTime?: string,
    orderMeta?: OrderMeta
  ) => Promise<string | number | null | undefined>;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function roundCurrency(value: number): number {
  return Math.round(Math.max(0, value) * 100) / 100;
}

function isValidTableNumber(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return false;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) && parsed > 0;
}

export function useCartModalLogic({
  isOpen,
  onClose,
  cart,
  totalPrice,
  pickupTime,
  availablePickupSlots,
  user,
  sendOrder,
}: UseCartModalLogicParams) {
  const [confirmedOrder, setConfirmedOrder] =
    useState<ConfirmedOrderData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderType, setOrderType] = useState('counter');
  const [calendarExceptions, setCalendarExceptions] = useState<
    CalendarException[]
  >([]);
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

  const {
    getItemDepartment,
    cartError,
    setCartError,
    calculateFinalTotal,
    checkoutMeta,
  } = useCart();

  const metaOrderType = checkoutMeta?.orderType ?? 'counter';
  const metaTableNumber = checkoutMeta?.tableNumber ?? '';
  const metaDeliveryAddress = checkoutMeta?.deliveryAddress ?? '';
  const metaCovers = checkoutMeta?.covers ?? '1';

  const safeCart = Array.isArray(cart) ? cart : [];
  const safeSlots = Array.isArray(availablePickupSlots)
    ? availablePickupSlots
    : [];
  const [displayTotal, setDisplayTotal] = useState(() =>
    roundCurrency(toSafeNumber(totalPrice, 0))
  );

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleInfoChange = useCallback((field: string, value: string) => {
    setAdditionalInfo((prev) => ({ ...prev, [field]: value }));
  }, []);

  const clearCartError = useCallback(() => {
    setCartError(null);
  }, [setCartError]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setOrderType(metaOrderType || 'counter');
    setAdditionalInfo({
      tableNumber: metaTableNumber,
      deliveryAddress: metaDeliveryAddress,
      covers: metaCovers || '1',
    });
    setAppliedCoupon(null);

    fetch('/api/calendar')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled && isMountedRef.current && data?.success) {
          setCalendarExceptions(
            Array.isArray(data.exceptions) ? data.exceptions : []
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Errore caricamento eccezioni calendario:', err);
        }
      });

    fetch('/api/settings')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (
          !cancelled &&
          isMountedRef.current &&
          data?.success &&
          data.settings?.order_types_config
        ) {
          try {
            const parsed = JSON.parse(data.settings.order_types_config);
            setOrderFees({
              tableServiceFee: roundCurrency(
                toSafeNumber(parsed?.tableServiceFee, 0)
              ),
              deliveryFee: roundCurrency(toSafeNumber(parsed?.deliveryFee, 0)),
            });
          } catch (e) {
            console.error('Errore parsing order_types_config:', e);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Errore caricamento tariffe ordine:', err);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, metaOrderType, metaTableNumber, metaDeliveryAddress, metaCovers]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const updateDisplayTotal = async () => {
      const coversNum = Math.max(1, parseInt(additionalInfo.covers, 10) || 1);
      const computed =
        typeof calculateFinalTotal === 'function'
          ? await calculateFinalTotal(orderType, coversNum)
          : toSafeNumber(totalPrice, 0);

      if (!cancelled && isMountedRef.current) {
        setDisplayTotal(roundCurrency(toSafeNumber(computed, 0)));
      }
    };

    void updateDisplayTotal();

    return () => {
      cancelled = true;
    };
  }, [isOpen, totalPrice, orderType, additionalInfo.covers, calculateFinalTotal]);

  useEffect(() => {
    if (!isOpen || confirmedOrder) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, confirmedOrder, isSubmitting, onClose]);

  const hasOnlyFixedTime =
    safeCart.length > 0 &&
    safeCart.every((item) => {
      const deptInfo =
        typeof getItemDepartment === 'function'
          ? getItemDepartment(item)
          : { isIgnored: false, fixedTimeMinutes: null };
      return Boolean(deptInfo?.isIgnored && deptInfo?.fixedTimeMinutes);
    });

  const fixedMinutes =
    hasOnlyFixedTime && safeCart.length > 0
      ? Math.max(
          1,
          toSafeNumber(getItemDepartment(safeCart[0])?.fixedTimeMinutes, 1)
        )
      : 1;

  const grossTotal = roundCurrency(displayTotal);
  const discountAmount = appliedCoupon
    ? roundCurrency(
        Math.min(grossTotal, toSafeNumber(appliedCoupon.discountAmount, 0))
      )
    : 0;
  const finalPayableTotal = roundCurrency(grossTotal - discountAmount);

  const handleOrderSubmit = async () => {
    if (!user || isSubmitting) return;
    setIsSubmitting(true);
    setCartError(null);

    if (orderType === 'table') {
      if (!isValidTableNumber(additionalInfo.tableNumber)) {
        setCartError('Inserisci un numero di tavolo valido.');
        setIsSubmitting(false);
        return;
      }
    } else if (orderType === 'delivery') {
      if (
        !additionalInfo.deliveryAddress ||
        additionalInfo.deliveryAddress.trim() === ''
      ) {
        setCartError('Inserisci un indirizzo di consegna valido.');
        setIsSubmitting(false);
        return;
      }
    }

    try {
      const finalSlot =
        pickupTime || (safeSlots.length > 0 ? safeSlots[0] : '19:00');
      const calendarCheck = validateCalendarAndSchedule(
        finalSlot,
        calendarExceptions
      );

      if (!calendarCheck.isValid) {
        setCartError(
          calendarCheck.error || 'Il locale è chiuso in questa data.'
        );
        return;
      }

      const orderMeta: OrderMeta = {
        orderType,
        tableNumber:
          orderType === 'table' ? additionalInfo.tableNumber.trim() : null,
        deliveryAddress:
          orderType === 'delivery'
            ? additionalInfo.deliveryAddress.trim()
            : null,
        covers:
          orderType === 'table'
            ? Math.max(1, parseInt(additionalInfo.covers, 10) || 1)
            : null,
        couponCode: appliedCoupon?.code ?? null,
      };

      const customerName = user.name?.trim() || 'Cliente';
      const result = await sendOrder(customerName, finalSlot, orderMeta);

      if (!result || !isMountedRef.current) return;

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
        items: [...safeCart],
      });
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const closeConfirmationAndModal = useCallback(() => {
    setConfirmedOrder(null);
    onClose();
  }, [onClose]);

  return {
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
  };
}