//tests/unit/useCategoryIngredients.test.ts

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useCategoryIngredients } from "../../src/hooks/useCategoryIngredients";

const PAYLOAD = {
  success: true,
  categories: [{ id: 1, name: "Pizze", slug: "pizze", hasIngredients: true }],
  ingredients: [{ id: 10, name: "Mozzarella", price: 1.5, isSpecial: false, inStock: true }],
  categoryIngredients: [{ categoryId: 1, ingredientId: 10, quantity: 100 }],
};

describe("useCategoryIngredients", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carica categorie, ingredienti e grammature iniziali e salva con PUT", async () => {
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) => {
        if (init?.method === "PUT") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => PAYLOAD,
        });
      }
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useCategoryIngredients());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.activeTab).toBe(1);
    expect(result.current.quantities["1-10"]).toBe(100);

    act(() => {
      result.current.handleQuantityChange(1, 10, "150");
    });
    expect(result.current.quantities["1-10"]).toBe("150");

    await act(async () => {
      await result.current.handleSaveAll();
    });

    expect(result.current.message).toBe("Modifiche salvate con successo!");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/category-ingredients",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          items: [{ categoryId: 1, ingredientId: 10, quantity: 150 }],
        }),
      })
    );
  });

  it("imposta un messaggio di errore se PUT fallisce", async () => {
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) => {
        if (init?.method === "PUT") {
          return Promise.resolve({
            ok: false,
            json: async () => ({ success: false }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => PAYLOAD,
        });
      }
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useCategoryIngredients());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.handleSaveAll();
    });

    expect(result.current.message).toBe("Errore durante il salvataggio.");
  });
});