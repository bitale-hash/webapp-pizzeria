//admin/PromoEFedelta/page
"use client";

import React from "react";
import styles from "./promoefedelta.module.css";
import { usePromoFedelta } from "../../../hooks/usePromoFedelta";
import { ProductDiscountsManager } from "../../../components/admin/promo-e-fedelta/ProductDiscountsManager";
import { CouponTemplatesManager } from "../../../components/admin/promo-e-fedelta/CouponTemplatesManager";
import {
  CouponTemplate,
  ProductDiscount,
  SelectOption,
} from "../../../types/promo";

const ERROR_BOX_STYLE: React.CSSProperties = {
  marginBottom: "1rem",
  padding: "0.75rem 1rem",
  borderRadius: "0.5rem",
  backgroundColor: "rgba(239, 68, 68, 0.15)",
  border: "1px solid rgba(239, 68, 68, 0.5)",
  color: "#fca5a5",
};

interface PageProps {
  categories?: SelectOption[];
  products?: SelectOption[];
  initialProductDiscounts?: ProductDiscount[];
  initialCouponTemplates?: CouponTemplate[];
}

export default function PromoFedeltaPage({
  categories = [],
  products = [],
  initialProductDiscounts = [],
  initialCouponTemplates = [],
}: PageProps) {
  const {
    activeTab,
    setActiveTab,
    discounts,
    coupons,
    loadingData,
    errorMsg,
    handleCreateDiscount,
    handleToggleDiscount,
    handleDeleteDiscount,
    handleCreateCoupon,
    handleToggleCoupon,
    handleDeleteCoupon,
  } = usePromoFedelta({
    initialProductDiscounts,
    initialCouponTemplates,
  });

  return (
    <div className="mainContainer">
      <header className="header">
        <div>
          <h1 className="title">Promo &amp; Fedeltà</h1>
          <p className="subtitle">
            Gestisci gli sconti percentuali sul menu e i coupon in euro per
            punti e clienti.
          </p>
        </div>

        <nav
          className={styles.tabBar}
          aria-label="Sezioni Promo e Fedeltà"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "products"}
            onClick={() => setActiveTab("products")}
            className={`${styles.tabBtn} ${
              activeTab === "products" ? styles.tabBtnActive : ""
            }`}
          >
            Sconti Prodotti (%)
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "coupons"}
            onClick={() => setActiveTab("coupons")}
            className={`${styles.tabBtn} ${
              activeTab === "coupons" ? styles.tabBtnActive : ""
            }`}
          >
            Coupon &amp; Fedeltà (€)
          </button>
        </nav>
      </header>

      {errorMsg && (
        <div role="alert" style={ERROR_BOX_STYLE}>
          {errorMsg}
        </div>
      )}

      {loadingData ? (
        <p role="status" className="subtitle">
          Caricamento promozioni e coupon...
        </p>
      ) : activeTab === "products" ? (
        <ProductDiscountsManager
          key="discounts-manager"
          categories={categories}
          products={products}
          initialDiscounts={discounts}
          onCreate={handleCreateDiscount}
          onToggle={handleToggleDiscount}
          onDelete={handleDeleteDiscount}
        />
      ) : (
        <CouponTemplatesManager
          key="coupons-manager"
          initialTemplates={coupons}
          onCreate={handleCreateCoupon}
          onToggle={handleToggleCoupon}
          onDelete={handleDeleteCoupon}
        />
      )}
    </div>
  );
}