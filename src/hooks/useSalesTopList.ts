//src/hooks/useSalesTopList.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface TopProduct {
  id: number | string;
  name: string;
  totalSold: number;
  totalRevenue: number;
}

type RawTopProduct = Partial<TopProduct> & {
  id: number | string;
  name: string;
};

function normalizeProducts(rawList: unknown): TopProduct[] {
  if (!Array.isArray(rawList)) return [];

  return rawList.map((item: RawTopProduct) => {
    const parsedSold = Number(item.totalSold);
    const parsedRevenue = Number(item.totalRevenue);

    return {
      id: item.id,
      name: typeof item.name === "string" ? item.name : "",
      totalSold: Number.isFinite(parsedSold) ? parsedSold : 0,
      totalRevenue: Number.isFinite(parsedRevenue) ? parsedRevenue : 0,
    };
  });
}

export function useSalesTopList(initialPeriod = "1month") {
  const [period, setPeriod] = useState<string>(initialPeriod);
  const [products, setProducts] = useState<TopProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchTopProducts = useCallback(async (selectedPeriod: string) => {
    const currentRequestId = ++requestIdRef.current;

    if (isMountedRef.current) {
      setLoading(true);
    }

    try {
      const res = await fetch(
        `/api/stats/top-products?period=${encodeURIComponent(selectedPeriod)}`,
        { cache: "no-store" }
      );
      const data = await res.json().catch(() => null);

      if (!isMountedRef.current || currentRequestId !== requestIdRef.current) {
        return;
      }

      if (res.ok && data?.success) {
        setProducts(normalizeProducts(data.products));
      } else {
        setProducts([]);
      }
    } catch {
      if (isMountedRef.current && currentRequestId === requestIdRef.current) {
        setProducts([]);
      }
    } finally {
      if (isMountedRef.current && currentRequestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchTopProducts(period);
  }, [period, fetchTopProducts]);

  return {
    period,
    setPeriod,
    products,
    loading,
    fetchTopProducts,
  };
}