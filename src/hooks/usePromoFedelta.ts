//src/hooks/usePromoFedelta.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CouponTemplate,
  CreateCouponTemplateInput,
  CreateProductDiscountInput,
  ProductDiscount,
} from "../types/promo";
import { getErrorMessage } from "../util/promoUtils";

export type PromoTab = "products" | "coupons";

interface UsePromoFedeltaOptions {
  initialProductDiscounts?: ProductDiscount[];
  initialCouponTemplates?: CouponTemplate[];
}

export function usePromoFedelta({
  initialProductDiscounts = [],
  initialCouponTemplates = [],
}: UsePromoFedeltaOptions = {}) {
  const [activeTab, setActiveTab] = useState<PromoTab>("products");
  const [discounts, setDiscounts] = useState<ProductDiscount[]>(
    initialProductDiscounts
  );
  const [coupons, setCoupons] = useState<CouponTemplate[]>(
    initialCouponTemplates
  );
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadInitialData = useCallback(async () => {
    if (!isMountedRef.current) return;
    setLoadingData(true);
    setErrorMsg(null);

    try {
      const [discRes, coupRes] = await Promise.all([
        fetch("/api/product-discounts", { cache: "no-store" }),
        fetch("/api/coupon-templates", { cache: "no-store" }),
      ]);

      const discJson = await discRes.json().catch(() => null);
      const coupJson = await coupRes.json().catch(() => null);

      if (!discRes.ok || discJson?.success === false) {
        throw new Error(
          discJson?.error || "Errore nel caricamento degli sconti"
        );
      }
      if (!coupRes.ok || coupJson?.success === false) {
        throw new Error(
          coupJson?.error || "Errore nel caricamento dei coupon"
        );
      }

      if (!isMountedRef.current) return;
      setDiscounts(Array.isArray(discJson?.data) ? discJson.data : []);
      setCoupons(Array.isArray(coupJson?.data) ? coupJson.data : []);
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      setErrorMsg(
        getErrorMessage(err, "Errore durante il caricamento dei dati")
      );
    } finally {
      if (isMountedRef.current) {
        setLoadingData(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleCreateDiscount = useCallback(
    async (data: CreateProductDiscountInput): Promise<ProductDiscount> => {
      if (isMountedRef.current) setErrorMsg(null);
      const res = await fetch("/api/product-discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const msg =
          json?.error || "Errore durante il salvataggio dello sconto prodotto";
        if (isMountedRef.current) setErrorMsg(msg);
        throw new Error(msg);
      }
      const created: ProductDiscount = json?.data ?? json;
      if (isMountedRef.current) {
        setDiscounts((prev) => [created, ...prev]);
      }
      return created;
    },
    []
  );

  const handleToggleDiscount = useCallback(
    async (id: string, isActive: boolean): Promise<void> => {
      if (isMountedRef.current) setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/product-discounts/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive }),
          }
        );
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) {
          const msg =
            json?.error || "Errore durante l'aggiornamento dello stato sconto";
          if (isMountedRef.current) setErrorMsg(msg);
          throw new Error(msg);
        }
        if (isMountedRef.current) {
          setDiscounts((prev) =>
            prev.map((item) => (item.id === id ? { ...item, isActive } : item))
          );
        }
      } catch (err: unknown) {
        const msg = getErrorMessage(
          err,
          "Errore durante l'aggiornamento dello stato sconto"
        );
        if (isMountedRef.current) setErrorMsg(msg);
        throw err instanceof Error ? err : new Error(msg);
      }
    },
    []
  );

  const handleDeleteDiscount = useCallback(async (id: string): Promise<void> => {
    if (isMountedRef.current) setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/product-discounts/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const msg = json?.error || "Errore durante l'eliminazione dello sconto";
        if (isMountedRef.current) setErrorMsg(msg);
        throw new Error(msg);
      }
      if (isMountedRef.current) {
        setDiscounts((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(
        err,
        "Errore durante l'eliminazione dello sconto"
      );
      if (isMountedRef.current) setErrorMsg(msg);
      throw err instanceof Error ? err : new Error(msg);
    }
  }, []);

  const handleCreateCoupon = useCallback(
    async (data: CreateCouponTemplateInput): Promise<CouponTemplate> => {
      if (isMountedRef.current) setErrorMsg(null);
      try {
        const res = await fetch("/api/coupon-templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) {
          const msg =
            json?.error || "Errore durante la creazione del template coupon";
          if (isMountedRef.current) setErrorMsg(msg);
          throw new Error(msg);
        }
        const created: CouponTemplate = json?.data ?? json;
        if (isMountedRef.current) {
          setCoupons((prev) => [created, ...prev]);
        }
        return created;
      } catch (err: unknown) {
        const msg = getErrorMessage(
          err,
          "Errore durante la creazione del template coupon"
        );
        if (isMountedRef.current) setErrorMsg(msg);
        throw err instanceof Error ? err : new Error(msg);
      }
    },
    []
  );

  const handleToggleCoupon = useCallback(
    async (id: string, isActive: boolean): Promise<void> => {
      if (isMountedRef.current) setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/coupon-templates/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive }),
          }
        );
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) {
          const msg = json?.error || "Errore durante l'aggiornamento del coupon";
          if (isMountedRef.current) setErrorMsg(msg);
          throw new Error(msg);
        }
        if (isMountedRef.current) {
          setCoupons((prev) =>
            prev.map((item) => (item.id === id ? { ...item, isActive } : item))
          );
        }
      } catch (err: unknown) {
        const msg = getErrorMessage(
          err,
          "Errore durante l'aggiornamento del coupon"
        );
        if (isMountedRef.current) setErrorMsg(msg);
        throw err instanceof Error ? err : new Error(msg);
      }
    },
    []
  );

  const handleDeleteCoupon = useCallback(async (id: string): Promise<void> => {
    if (isMountedRef.current) setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/coupon-templates/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const msg = json?.error || "Errore durante l'eliminazione del coupon";
        if (isMountedRef.current) setErrorMsg(msg);
        throw new Error(msg);
      }
      if (isMountedRef.current) {
        setCoupons((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(
        err,
        "Errore durante l'eliminazione del coupon"
      );
      if (isMountedRef.current) setErrorMsg(msg);
      throw err instanceof Error ? err : new Error(msg);
    }
  }, []);

  return {
    activeTab,
    setActiveTab,
    discounts,
    coupons,
    loadingData,
    errorMsg,
    loadInitialData,
    handleCreateDiscount,
    handleToggleDiscount,
    handleDeleteDiscount,
    handleCreateCoupon,
    handleToggleCoupon,
    handleDeleteCoupon,
  };
}