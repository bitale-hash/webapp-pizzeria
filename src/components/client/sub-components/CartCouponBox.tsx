'use client';

import React, { useEffect, useState } from 'react';

export interface AppliedCoupon {
  id: string;
  code: string;
  title: string;
  discountAmount: number;
  minOrderAmount: number;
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

interface CartCouponBoxProps {
  orderSubtotal: number;
  appliedCoupon: AppliedCoupon | null;
  onApplyCoupon: (coupon: AppliedCoupon | null) => void;
  disabled?: boolean;
}

export default function CartCouponBox({
  orderSubtotal,
  appliedCoupon,
  onApplyCoupon,
  disabled = false,
}: CartCouponBoxProps) {
  const [couponInput, setCouponInput] = useState('');
  const [myCoupons, setMyCoupons] = useState<AvailableUserCoupon[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [validating, setValidating] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchAvailableCoupons() {
      setLoadingCoupons(true);
      try {
        const res = await fetch('/api/profile', { cache: 'no-store' });
        const json = await res.json();
        if (!active || !res.ok || !json?.success || !Array.isArray(json?.data?.coupons)) {
          return;
        }

        const now = Date.now();
        const usable = json.data.coupons
          .filter((c: any) => {
            if (c.usedAt) return false;
            if (c.expiresAt && new Date(c.expiresAt).getTime() < now) return false;
            return true;
          })
          .map((c: any) => ({
            id: String(c.id),
            code: String(c.code),
            discountAmount: Number(c.discountAmount ?? 0),
            minOrderAmount: Number(c.minOrderAmount ?? 0),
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
    };
  }, []);

  useEffect(() => {
    if (!appliedCoupon) return;
    if (orderSubtotal <= 0 || orderSubtotal < appliedCoupon.minOrderAmount) {
      setCouponError(
        `Coupon ${appliedCoupon.code} rimosso: spesa minima richiesta €${appliedCoupon.minOrderAmount.toFixed(2)}.`
      );
      onApplyCoupon(null);
    }
  }, [orderSubtotal, appliedCoupon, onApplyCoupon]);

  const validateAndApply = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setCouponError('Inserisci o seleziona un codice coupon.');
      return;
    }

    if (orderSubtotal <= 0) {
      setCouponError('Aggiungi almeno un prodotto prima di applicare un coupon.');
      return;
    }

    setValidating(true);
    setCouponError(null);

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          orderSubtotal,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data) {
        setCouponError(json?.error || 'Coupon non valido o non applicabile.');
        return;
      }

      const validCoupon: AppliedCoupon = {
        id: String(json.data.id),
        code: String(json.data.code),
        title: String(json.data.title || json.data.code),
        discountAmount: Number(json.data.discountAmount ?? 0),
        minOrderAmount: Number(json.data.minOrderAmount ?? 0),
      };

      onApplyCoupon(validCoupon);
      setCouponInput(validCoupon.code);
      setCouponError(null);
    } catch {
      setCouponError('Errore di rete durante la verifica del coupon.');
    } finally {
      setValidating(false);
    }
  };

  const handleRemoveCoupon = () => {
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
        <span className="label m-0">🎟️ Coupon sconto</span>
        {appliedCoupon && (
          <span className="badgePaid">-€{effectiveDiscount.toFixed(2)}</span>
        )}
      </div>

      {!appliedCoupon && !loadingCoupons && myCoupons.length > 0 && (
        <div>
          <label htmlFor="cart-coupon-select" className="label">
            I tuoi coupon disponibili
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
            <option value="">-- Seleziona un coupon ({myCoupons.length}) --</option>
            {myCoupons.map((c) => {
              const title = c.couponTemplate?.title || c.code;
              const minTxt =
                c.minOrderAmount > 0 ? ` · min. €${c.minOrderAmount.toFixed(2)}` : '';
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
              Codice: <code>{appliedCoupon.code}</code>
              {appliedCoupon.minOrderAmount > 0 &&
                ` · Min. €${appliedCoupon.minOrderAmount.toFixed(2)}`}
            </span>
          </div>
          <button
            type="button"
            className="buttonToggle"
            onClick={handleRemoveCoupon}
            disabled={disabled}
          >
            Rimuovi
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input
            type="text"
            className="input flex-grow"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            placeholder="Codice coupon (es. PUNTI-5CE984)"
            disabled={disabled || validating}
          />
          <button
            type="button"
            className="buttonToggle"
            onClick={() => validateAndApply(couponInput)}
            disabled={disabled || validating || !couponInput.trim()}
          >
            {validating ? '...' : 'Applica'}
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