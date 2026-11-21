// src/app/admin/gestione-avanzata/page.tsx
"use client";

import { useState } from "react";
import { ProductDiscountsManager } from "../../../components/admin/promo-e-fedelta/ProductDiscountsManager";
import { CouponTemplatesManager } from "../../../components/admin/promo-e-fedelta/CouponTemplatesManager";
import { CouponTemplate, ProductDiscount, SelectOption } from "../../../types/promo";

interface PageProps {
  categories?: SelectOption[];
  products?: SelectOption[];
  initialProductDiscounts?: ProductDiscount[];
  initialCouponTemplates?: CouponTemplate[];
}

export default function PromoEFedeltaPage({
  categories = [],
  products = [],
  initialProductDiscounts = [],
  initialCouponTemplates = [],
}: PageProps) {
  const [activeTab, setActiveTab] = useState<"products" | "coupons">("products");

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8 text-neutral-100">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-neutral-800">
        <div>
          <p className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
            Area Admin · Pizzeria
          </p>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">
            Promo &amp; Fedeltà
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Gestisci gli sconti percentuali sul menu e i coupon in euro per punti e clienti.
          </p>
        </div>

        <nav className="inline-flex rounded-xl bg-neutral-900 p-1 border border-neutral-800 self-start">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === "products"
                ? "bg-amber-400 text-neutral-950 font-semibold"
                : "text-neutral-300 hover:text-white"
            }`}
          >
            Sconti Prodotti (%)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("coupons")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === "coupons"
                ? "bg-amber-400 text-neutral-950 font-semibold"
                : "text-neutral-300 hover:text-white"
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
          onCreate={async (data) => {
            return { ...data, id: crypto.randomUUID() };
          }}
          onToggle={async () => {}}
          onDelete={async () => {}}
        />
      ) : (
        <CouponTemplatesManager
          initialTemplates={initialCouponTemplates}
          onCreate={async (data) => {
            return { ...data, id: crypto.randomUUID() };
          }}
          onToggle={async () => {}}
          onDelete={async () => {}}
        />
      )}
    </div>
  );
}