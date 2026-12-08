//tests/unit/usePanoramica.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => {
  return {
    fetchMock: vi.fn(),
    alertMock: vi.fn(),
  };
});

import { usePanoramica } from "../../src/hooks/usePanoramica";

describe("hooks/usePanoramica - Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetchMock);
    vi.stubGlobal("alert", mocks.alertMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("carica e normalizza gli ingredienti (sia snake_case che camelCase) e imposta loading a false", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ingredients: [
          {
            id: "1",
            name: "Mozzarella fior di latte",
            price: "1.5",
            is_special: 1,
            in_stock: 0,
          },
          {
            id: 2,
            name: "Tartufo nero",
            price: 4,
            isSpecial: true,
            inStock: true,
          },
        ],
      }),
    });

    const { result } = renderHook(() => usePanoramica());

    expect(result.current.loading).toBe(true);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.ingredients).toEqual([
      {
        id: 1,
        name: "Mozzarella fior di latte",
        price: 1.5,
        isSpecial: true,
        inStock: false,
      },
      {
        id: 2,
        name: "Tartufo nero",
        price: 4,
        isSpecial: true,
        inStock: true,
      },
    ]);
  });

  it("sanitizza prezzi non numerici (NaN) a 0 e gestisce risposte HTTP non-OK nel caricamento", async () => {
    mocks.fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: 3,
              name: "Origano",
              price: "non-valido",
              isSpecial: false,
              inStock: true,
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: "Errore server" }),
      });

    const { result, rerender } = renderHook(() => usePanoramica());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.ingredients).toEqual([
      {
        id: 3,
        name: "Origano",
        price: 0,
        isSpecial: false,
        inStock: true,
      },
    ]);

    rerender();
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
  });

  it("aggiorna inStock tramite PUT /api/ingredients/:id quando la risposta è ok", async () => {
    mocks.fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { id: 10, name: "Basilico", price: 0, isSpecial: false, inStock: true },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });

    const { result } = renderHook(() => usePanoramica());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.handleToggleStock(10, true);
    });

    expect(mocks.fetchMock).toHaveBeenLastCalledWith("/api/ingredients/10", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inStock: false, in_stock: false }),
    });
    expect(result.current.ingredients[0].inStock).toBe(false);
    expect(result.current.updatingId).toBeNull();
    expect(mocks.alertMock).not.toHaveBeenCalled();
  });

  it("mostra alert e mantiene invariato lo stato se PUT fallisce o va in errore di rete", async () => {
    mocks.fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { id: 5, name: "Salame piccante", price: 1, isSpecial: false, inStock: true },
        ],
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
      })
      .mockRejectedValueOnce(new Error("Network failure"));

    const { result } = renderHook(() => usePanoramica());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.handleToggleStock(5, true);
    });
    expect(mocks.alertMock).toHaveBeenCalledWith(
      "Errore durante l'aggiornamento dello stock."
    );
    expect(result.current.ingredients[0].inStock).toBe(true);

    await act(async () => {
      await result.current.handleToggleStock(5, true);
    });
    expect(mocks.alertMock).toHaveBeenCalledWith("Errore di connessione.");
    expect(result.current.updatingId).toBeNull();
  });

  it("gestisce errori nel caricamento iniziale senza bloccare loading", async () => {
    mocks.fetchMock.mockRejectedValueOnce(new Error("Fetch error"));

    const { result } = renderHook(() => usePanoramica());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.ingredients).toEqual([]);
  });
});