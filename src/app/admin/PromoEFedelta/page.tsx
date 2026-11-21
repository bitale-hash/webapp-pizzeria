'use client';

import React, { useState } from "react";
import styles from "./promoefedelta.module.css";
import { ProductDiscountsManager } from "../../../components/admin/promo-e-fedelta/ProductDiscountsManager";
import { CouponTemplatesManager } from "../../../components/admin/promo-e-fedelta/CouponTemplatesManager";
import { CouponTemplate, ProductDiscount, SelectOption } from "../../../types/promo";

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
  const [activeTab, setActiveTab] = useState<"products" | "coupons">("products");

  // --- Handlers Sconti Prodotti (%) ---
  const handleCreateDiscount = async (data: Omit<ProductDiscount, "id">): Promise<ProductDiscount> => {
    const res = await fetch("/api/admin/product-discounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Errore durante il salvataggio dello sconto prodotto");
    return res.json();
  };

  const handleToggleDiscount = async (id: string, isActive: boolean): Promise<void> => {
    const res = await fetch(`/api/admin/product-discounts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    if (!res.ok) throw new Error("Errore durante l'aggiornamento dello stato sconto");
  };

  const handleDeleteDiscount = async (id: string): Promise<void> => {
    const res = await fetch(`/api/admin/product-discounts/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Errore durante l'eliminazione dello sconto");
  };

  // --- Handlers Coupon Template (€) ---
  const handleCreateCoupon = async (data: Omit<CouponTemplate, "id">): Promise<CouponTemplate> => {
    const res = await fetch("/api/admin/coupon-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Errore durante la creazione del template coupon");
    return res.json();
  };

  const handleToggleCoupon = async (id: string, isActive: boolean): Promise<void> => {
    const res = await fetch(`/api/admin/coupon-templates/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    if (!res.ok) throw new Error("Errore durante l'aggiornamento del coupon");
  };

  const handleDeleteCoupon = async (id: string): Promise<void> => {
    const res = await fetch(`/api/admin/coupon-templates/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Errore durante l'eliminazione del coupon");
  };

  return (
    <div className="mainContainer">
      <header className="header">
        <div>
          <h1 className="title">Promo &amp; Fedeltà</h1>
          <p className="subtitle">
            Gestisci gli sconti percentuali sul menu e i coupon in euro per punti e clienti.
          </p>
        </div>

        <nav className={styles.tabBar} aria-label="Sezioni Promo e Fedeltà">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`${styles.tabBtn} ${
              activeTab === "products" ? styles.tabBtnActive : ""
            }`}
          >
            Sconti Prodotti (%)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("coupons")}
            className={`${styles.tabBtn} ${
              activeTab === "coupons" ? styles.tabBtnActive : ""
            }`}
          >
            Coupon &amp; Fedeltà (€)
          </button>
        </nav>
      </header>

      {activeTab === "products" ? (
        <ProductDiscountsManager
          categories={categories}
          products={products}
          initialDiscounts={initialProductDiscounts}
          onCreate={handleCreateDiscount}
          onToggle={handleToggleDiscount}
          onDelete={handleDeleteDiscount}
        />
      ) : (
        <CouponTemplatesManager
          initialTemplates={initialCouponTemplates}
          onCreate={handleCreateCoupon}
          onToggle={handleToggleCoupon}
          onDelete={handleDeleteCoupon}
        />
      )}
    </div>
  );
}