//src/components/client/profilo/MyCouponsSection.tsx

"use client";

import React from "react";
import type { CouponFilter } from "../../../hooks/useClientProfile";
import {
  formatPromoDate,
  getCouponStatus,
  isCouponUsed,
  type NormalizedUserCoupon,
} from "../../../util/promoUtils";
import styles from "../../../app/client/profilo/page.module.css";

interface MyCouponsSectionProps {
  allCoupons: NormalizedUserCoupon[];
  unusedCoupons: NormalizedUserCoupon[];
  usedCoupons: NormalizedUserCoupon[];
  filteredCoupons: NormalizedUserCoupon[];
  couponFilter: CouponFilter;
  copiedCode: string | null;
  onFilterChange: (filter: CouponFilter) => void;
  onCopyCode: (code: string) => void;
}

const ACTIVE_FILTER_STYLE: React.CSSProperties = {
  borderColor: "#f97316",
  color: "#f97316",
};

const HEADER_ROW_STYLE: React.CSSProperties = {
  marginBottom: "1rem",
};

const CODE_ROW_STYLE: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.5rem",
};

const USED_ORDER_STYLE: React.CSSProperties = {
  marginTop: "0.35rem",
};

function toSafeNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export default function MyCouponsSection({
  allCoupons,
  unusedCoupons,
  usedCoupons,
  filteredCoupons,
  couponFilter,
  copiedCode,
  onFilterChange,
  onCopyCode,
}: MyCouponsSectionProps) {
  const emptyMessage =
    couponFilter === "used"
      ? "Non hai ancora coupon utilizzati."
      : couponFilter === "unused"
        ? "Non hai coupon non usati al momento."
        : "Non hai ancora coupon assegnati o riscattati.";

  return (
    <section className="section m-0">
      <div className="flex-between flex-wrap gap-2" style={HEADER_ROW_STYLE}>
        <h2 className="sectionTitle m-0">I miei coupon ({allCoupons.length})</h2>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="buttonToggle"
            aria-pressed={couponFilter === "all"}
            onClick={() => onFilterChange("all")}
            style={couponFilter === "all" ? ACTIVE_FILTER_STYLE : undefined}
          >
            Tutti ({allCoupons.length})
          </button>

          <button
            type="button"
            className="buttonToggle"
            aria-pressed={couponFilter === "unused"}
            onClick={() => onFilterChange("unused")}
            style={couponFilter === "unused" ? ACTIVE_FILTER_STYLE : undefined}
          >
            Non usati ({unusedCoupons.length})
          </button>

          <button
            type="button"
            className="buttonToggle"
            aria-pressed={couponFilter === "used"}
            onClick={() => onFilterChange("used")}
            style={couponFilter === "used" ? ACTIVE_FILTER_STYLE : undefined}
          >
            Usati ({usedCoupons.length})
          </button>
        </div>
      </div>

      {filteredCoupons.length === 0 ? (
        <p className="subtitle">{emptyMessage}</p>
      ) : (
        <ul className={styles.couponList}>
          {filteredCoupons.map((coupon: NormalizedUserCoupon) => {
            const status = getCouponStatus(coupon);
            const discountVal = toSafeNumber(coupon.discountAmount, 0);
            const minOrderVal = toSafeNumber(coupon.minOrderAmount, 0);
            const used = isCouponUsed(coupon);

            return (
              <li key={coupon.id} className={`card ${styles.couponItem}`}>
                <div className="flex-between gap-2">
                  <strong className={styles.couponTitle}>
                    {coupon.couponTemplate?.title || coupon.code}
                  </strong>
                  <span className={status.badgeClass}>{status.label}</span>
                </div>

                <div className={styles.couponAmountRow}>
                  Sconto: <strong>€{discountVal.toFixed(2)}</strong>
                  {minOrderVal > 0 && (
                    <span className="subtitle">
                      {" "}
                      · Min. ordine €{minOrderVal.toFixed(2)}
                    </span>
                  )}
                </div>

                <div className={`flex-between gap-2 ${styles.couponMeta}`}>
                  <span style={CODE_ROW_STYLE}>
                    Codice:{" "}
                    <code className={styles.couponCode}>{coupon.code}</code>
                    {status.isAvailable && (
                      <button
                        type="button"
                        className="buttonToggle"
                        onClick={() => onCopyCode(coupon.code)}
                      >
                        {copiedCode === coupon.code ? "Copiato!" : "Copia"}
                      </button>
                    )}
                  </span>
                  <span>
                    {coupon.expiresAt
                      ? `Scade il ${formatPromoDate(coupon.expiresAt)}`
                      : "Nessuna scadenza"}
                  </span>
                </div>

                {used && coupon.usedOrderId && (
                  <div className="subtitle" style={USED_ORDER_STYLE}>
                    Utilizzato nell&apos;ordine:{" "}
                    <code>{coupon.usedOrderId}</code>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}