// src/components/client/sub-components/CartCouponBox.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../../context/LanguageContext';

export interface AppliedCoupon {
  id: string;
  code: string;
  title: string;
  discountAmount: number;
  minOrderAmount: number;
}

interface RawProfileCoupon {
  id?: string | number;
  code?: string;
  discountAmount?: number | string;
  minOrderAmount?: number | string;
  expiresAt?: string | null;
  usedAt?: string | null;
  couponTemplate?: {
    title?: string;
  };
}

interface AvailableUserCoupon {
  id: string;
  code: string;
  discountAmount: number;
  minOrderAmount: number;
  expiresAt?: string | null;
  usedAt?: string | null;
  couponTemplate?: {
    title?: string;
  };
}

export interface CartCouponBoxProps {
  orderSubtotal: number;
  appliedCoupon: AppliedCoupon | null;
  onApplyCoupon: (coupon: AppliedCoupon | null) => void;
  disabled?: boolean;
}

function toSafeNonNegative(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

export default function CartCouponBox({
  orderSubtotal,
  appliedCoupon,
  onApplyCoupon,
  disabled = false,
}: CartCouponBoxProps) {
  const { t } = useLanguage();
  const [couponInput, setCouponInput] = useState('');
  const [myCoupons, setMyCoupons] = useState<AvailableUserCoupon[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [validating, setValidating] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  const validateAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function fetchAvailableCoupons() {
      setLoadingCoupons(true);
      try {
        const res = await fetch('/api/profile', {
          cache: 'no-store',
          signal: controller.signal,
        });
        const json = await res.json();
        if (
          !active ||
          !res.ok ||
          !json?.success ||
          !Array.isArray(json?.data?.coupons)
        ) {
          return;
        }

        const now = Date.now();
        const usable: AvailableUserCoupon[] = (
          json.data.coupons as RawProfileCoupon[]
        )
          .filter((c) => {
            if (!c || !c.code || c.usedAt) return false;
            if (c.expiresAt) {
              const expTime = new Date(c.expiresAt).getTime();
              if (Number.isFinite(expTime) && expTime < now) return false;
            }
            return true;
          })
          .map((c) => ({
            id: String(c.id ?? c.code),
            code: String(c.code).trim().toUpperCase(),
            discountAmount: toSafeNonNegative(c.discountAmount, 0),
            minOrderAmount: toSafeNonNegative(c.minOrderAmount, 0),
            expiresAt: c.expiresAt ?? null,
            usedAt: c.usedAt ?? null,
            couponTemplate: c.couponTemplate,
          }));

        setMyCoupons(usable);
      } catch {
        // L'utente può comunque inserire il codice manualmente
      } finally {
        if (active) setLoadingCoupons(false);
      }
    }

    fetchAvailableCoupons();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    return () => {
      validateAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!appliedCoupon) return;
    if (orderSubtotal <= 0 || orderSubtotal < appliedCoupon.minOrderAmount) {
      setCouponError(
        t('errMinSpendRemoved', {
          code: appliedCoupon.code,
          amount: appliedCoupon.minOrderAmount.toFixed(2),
        })
      );
      onApplyCoupon(null);
    }
  }, [orderSubtotal, appliedCoupon, onApplyCoupon, t]);

  const validateAndApply = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setCouponError(t('errEnterCoupon'));
      return;
    }

    if (orderSubtotal <= 0) {
      setCouponError(t('errEmptyCartCoupon'));
      return;
    }

    validateAbortRef.current?.abort();
    const controller = new AbortController();
    validateAbortRef.current = controller;

    setValidating(true);
    setCouponError(null);

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          code,
          orderSubtotal,
        }),
      });

      const json = await res.json();
      if (controller.signal.aborted) return;

      if (!res.ok || !json?.success || !json?.data) {
        setCouponError(json?.error || t('errInvalidCoupon'));
        return;
      }

      const validCoupon: AppliedCoupon = {
        id: String(json.data.id),
        code: String(json.data.code).trim().toUpperCase(),
        title: String(json.data.title || json.data.code),
        discountAmount: toSafeNonNegative(json.data.discountAmount, 0),
        minOrderAmount: toSafeNonNegative(json.data.minOrderAmount, 0),
      };

      onApplyCoupon(validCoupon);
      setCouponInput(validCoupon.code);
      setCouponError(null);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setCouponError(t('errNetworkCoupon'));
    } finally {
      if (!controller.signal.aborted) {
        setValidating(false);
      }
    }
  };

  const handleRemoveCoupon = () => {
    validateAbortRef.current?.abort();
    onApplyCoupon(null);
    setCouponInput('');
    setCouponError(null);
  };

  const effectiveDiscount = appliedCoupon
    ? Math.min(Math.max(0, orderSubtotal), appliedCoupon.discountAmount)
    : 0;

  return (
    <section className="section flex-col gap-3 m-0">
      <div className="flex-between gap-2">
        <span className="label m-0">{t('couponTitle')}</span>
        {appliedCoupon && (
          <span className="badgePaid">-€{effectiveDiscount.toFixed(2)}</span>
        )}
      </div>

      {!appliedCoupon && !loadingCoupons && myCoupons.length > 0 && (
        <div>
          <label htmlFor="cart-coupon-select" className="label">
            {t('myCouponsLabel')}
          </label>
          <select
            id="cart-coupon-select"
            className="select"
            value=""
            disabled={disabled || validating}
            onChange={(e) => {
              if (e.target.value) {
                validateAndApply(e.target.value);
              }
            }}
          >
            <option value="">
              {t('selectCouponPlaceholder', { count: myCoupons.length })}
            </option>
            {myCoupons.map((c) => {
              const title = c.couponTemplate?.title || c.code;
              const minTxt =
                c.minOrderAmount > 0
                  ? t('minSpendShort', {
                      amount: c.minOrderAmount.toFixed(2),
                    })
                  : '';
              return (
                <option key={c.id} value={c.code}>
                  {title} (-€{c.discountAmount.toFixed(2)}
                  {minTxt}) [{c.code}]
                </option>
              );
            })}
          </select>
        </div>
      )}

      {appliedCoupon ? (
        <div className="flex-between gap-3">
          <div className="flex-col gap-1">
            <span className="font-bold">{appliedCoupon.title}</span>
            <span className="subtitle">
              {t('codeLabel')} <code>{appliedCoupon.code}</code>
              {appliedCoupon.minOrderAmount > 0 &&
                t('minSpendShort', {
                  amount: appliedCoupon.minOrderAmount.toFixed(2),
                })}
            </span>
          </div>
          <button
            type="button"
            className="buttonToggle"
            onClick={handleRemoveCoupon}
            disabled={disabled}
          >
            {t('removeCoupon')}
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input
            type="text"
            aria-label={t('couponInputAria')}
            className="input flex-grow"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (!disabled && !validating && couponInput.trim()) {
                  validateAndApply(couponInput);
                }
              }
            }}
            placeholder={t('couponPlaceholder')}
            disabled={disabled || validating}
          />
          <button
            type="button"
            className="buttonToggle"
            aria-busy={validating}
            onClick={() => validateAndApply(couponInput)}
            disabled={disabled || validating || !couponInput.trim()}
          >
            {validating ? '...' : t('applyCoupon')}
          </button>
        </div>
      )}

      {couponError && (
        <span className="badgePending" role="alert">
          {couponError}
        </span>
      )}
    </section>
  );
}