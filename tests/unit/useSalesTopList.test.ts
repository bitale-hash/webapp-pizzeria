//tests/unit/useSalesTopList.ts

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useSalesTopList } from "../../src/hooks/useSalesTopList";

describe("useSalesTopList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carica i prodotti più venduti per il periodo selezionato e aggiorna al cambio periodo", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url: string) => {
        if (url.includes("period=1month")) {
          return Promise.resolve({
            ok: true,
            json: async () => ({
              success: true,
              products: [
                { id: 1, name: "Margherita", totalSold: "42", totalRevenue: "336" },
              ],
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            products: [
              { id: 2, name: "Diavola", totalSold: 15, totalRevenue: 135.5 },
            ],
          }),
        });
      });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useSalesTopList("1month"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.products).toEqual([
      { id: 1, name: "Margherita", totalSold: 42, totalRevenue: 336 },
    ]);

    act(() => {
      result.current.setPeriod("7days");
    });

    await waitFor(() => {
      expect(result.current.products[0]?.name).toBe("Diavola");
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/stats/top-products?period=7days",
      { cache: "no-store" }
    );
  });

  it("svuota i prodotti e ferma il loading in caso di errore di rete", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("Errore rete"));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useSalesTopList());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.products).toEqual([]);
  });
});