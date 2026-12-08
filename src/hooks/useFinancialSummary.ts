//src/hooks/useFinancialSummary.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface SummaryData {
  totalRevenue: number;
  totalEstimatedCost: number;
  netProfit: number;
  totalOrders: number;
}

type RawSummaryData = Partial<Record<keyof SummaryData, unknown>>;

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeSummary(raw: unknown): SummaryData | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as RawSummaryData;

  return {
    totalRevenue: toFiniteNumber(record.totalRevenue),
    totalEstimatedCost: toFiniteNumber(record.totalEstimatedCost),
    netProfit: toFiniteNumber(record.netProfit),
    totalOrders: Math.max(0, Math.round(toFiniteNumber(record.totalOrders))),
  };
}

export function useFinancialSummary(initialPeriod = "1month") {
  const [period, setPeriod] = useState<string>(initialPeriod);
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchFinancialData = useCallback(async (selectedPeriod: string) => {
    const currentRequestId = ++requestIdRef.current;

    if (isMountedRef.current) {
      setLoading(true);
    }

    try {
      const res = await fetch(
        `/api/stats/financial-summary?period=${encodeURIComponent(selectedPeriod)}`,
        { cache: "no-store" }
      );
      const json = await res.json().catch(() => null);

      if (!isMountedRef.current || currentRequestId !== requestIdRef.current) {
        return;
      }

      if (res.ok && json?.success) {
        setData(normalizeSummary(json.summary));
      } else {
        setData(null);
      }
    } catch {
      if (isMountedRef.current && currentRequestId === requestIdRef.current) {
        setData(null);
      }
    } finally {
      if (isMountedRef.current && currentRequestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchFinancialData(period);
  }, [period, fetchFinancialData]);

  return {
    period,
    setPeriod,
    data,
    loading,
    fetchFinancialData,
  };
}