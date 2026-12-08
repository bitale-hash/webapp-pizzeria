//tests/unit/useFinancialSummary.test.ts

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useFinancialSummary } from "../../src/hooks/useFinancialSummary";

describe("useFinancialSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carica e normalizza i dati finanziari e aggiorna al cambio periodo", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("period=7days")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            summary: {
              totalRevenue: 450,
              totalEstimatedCost: 120,
              netProfit: 330,
              totalOrders: 18,
            },
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          success: true,
          summary: {
            totalRevenue: "1250.5",
            totalEstimatedCost: "310.25",
            netProfit: "940.25",
            totalOrders: "54",
          },
        }),
      });
    });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useFinancialSummary("1month"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toEqual({
      totalRevenue: 1250.5,
      totalEstimatedCost: 310.25,
      netProfit: 940.25,
      totalOrders: 54,
    });

    act(() => {
      result.current.setPeriod("7days");
    });

    await waitFor(() => {
      expect(result.current.data?.totalOrders).toBe(18);
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/stats/financial-summary?period=7days",
      { cache: "no-store" }
    );
  });

  it("imposta data a null in caso di risposta non valida o errore di rete", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("Errore rete"));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useFinancialSummary());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toBeNull();
  });
});