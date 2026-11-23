"use client";

import React, { useEffect, useState } from "react";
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
  const [discounts, setDiscounts] = useState<ProductDiscount[]>(initialProductDiscounts);
  const [coupons, setCoupons] = useState<CouponTemplate[]>(initialCouponTemplates);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      setLoadingData(true);
      setErrorMsg(null);
      try {
        const [discRes, coupRes] = await Promise.all([
          fetch("/api/product-discounts"),
          fetch("/api/coupon-templates"),
        ]);

        const discJson = await discRes.json();
        const coupJson = await coupRes.json();

        if (!discRes.ok || discJson?.success === false) {
          throw new Error(discJson?.error || "Errore nel caricamento degli sconti");
        }
        if (!coupRes.ok || coupJson?.success === false) {
          throw new Error(coupJson?.error || "Errore nel caricamento dei coupon");
        }

        if (active) {
          setDiscounts(Array.isArray(discJson.data) ? discJson.data : []);
          setCoupons(Array.isArray(coupJson.data) ? coupJson.data : []);
        }
      } catch (err: any) {
        if (active) {
          setErrorMsg(err?.message || "Errore durante il caricamento dei dati");
        }
      } finally {
        if (active) {
          setLoadingData(false);
        }
      }
    }

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  // --- Handlers Sconti Prodotti (%) ---
  const handleCreateDiscount = async (
    data: Omit<ProductDiscount, "id">
  ): Promise<ProductDiscount> => {
    setErrorMsg(null);
    const res = await fetch("/api/product-discounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok || json?.success === false) {
      const msg = json?.error || "Errore durante il salvataggio dello sconto prodotto";
      setErrorMsg(msg);
      throw new Error(msg);
    }
    const created: ProductDiscount = json.data ?? json;
    setDiscounts((prev) => [created, ...prev]);
    return created;
  };

  const handleToggleDiscount = async (id: string, isActive: boolean): Promise<void> => {
    setErrorMsg(null);
    const res = await fetch(`/api/product-discounts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    const json = await res.json();
    if (!res.ok || json?.success === false) {
      const msg = json?.error || "Errore durante l'aggiornamento dello stato sconto";
      setErrorMsg(msg);
      throw new Error(msg);
    }
    setDiscounts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isActive } : item))
    );
  };

  const handleDeleteDiscount = async (id: string): Promise<void> => {
    setErrorMsg(null);
    const res = await fetch(`/api/product-discounts/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || json?.success === false) {
      const msg = json?.error || "Errore durante l'eliminazione dello sconto";
      setErrorMsg(msg);
      throw new Error(msg);
    }
    setDiscounts((prev) => prev.filter((item) => item.id !== id));
  };

  // --- Handlers Coupon Template (€) ---
  const handleCreateCoupon = async (
    data: Omit<CouponTemplate, "id">
  ): Promise<CouponTemplate> => {
    setErrorMsg(null);
    const res = await fetch("/api/coupon-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok || json?.success === false) {
      const msg = json?.error || "Errore durante la creazione del template coupon";
      setErrorMsg(msg);
      throw new Error(msg);
    }
    const created: CouponTemplate = json.data ?? json;
    setCoupons((prev) => [created, ...prev]);
    return created;
  };

  const handleToggleCoupon = async (id: string, isActive: boolean): Promise<void> => {
    setErrorMsg(null);
    const res = await fetch(`/api/coupon-templates/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    const json = await res.json();
    if (!res.ok || json?.success === false) {
      const msg = json?.error || "Errore durante l'aggiornamento del coupon";
      setErrorMsg(msg);
      throw new Error(msg);
    }
    setCoupons((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isActive } : item))
    );
  };

  const handleDeleteCoupon = async (id: string): Promise<void> => {
    setErrorMsg(null);
    const res = await fetch(`/api/coupon-templates/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || json?.success === false) {
      const msg = json?.error || "Errore durante l'eliminazione del coupon";
      setErrorMsg(msg);
      throw new Error(msg);
    }
    setCoupons((prev) => prev.filter((item) => item.id !== id));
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

      {errorMsg && (
        <div
          role="alert"
          style={{
            marginBottom: "1rem",
            padding: "0.75rem 1rem",
            borderRadius: "0.5rem",
            backgroundColor: "rgba(239, 68, 68, 0.15)",
            border: "1px solid rgba(239, 68, 68, 0.5)",
            color: "#fca5a5",
          }}
        >
          {errorMsg}
        </div>
      )}

      {loadingData ? (
        <p className="subtitle">Caricamento promozioni e coupon...</p>
      ) : activeTab === "products" ? (
        <ProductDiscountsManager
          key={`discounts-${discounts.length}`}
          categories={categories}
          products={products}
          initialDiscounts={discounts}
          onCreate={handleCreateDiscount}
          onToggle={handleToggleDiscount}
          onDelete={handleDeleteDiscount}
        />
      ) : (
        <CouponTemplatesManager
          key={`coupons-${coupons.length}`}
          initialTemplates={coupons}
          onCreate={handleCreateCoupon}
          onToggle={handleToggleCoupon}
          onDelete={handleDeleteCoupon}
        />
      )}
    </div>
  );
}