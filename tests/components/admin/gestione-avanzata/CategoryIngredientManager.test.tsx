//tests/components/admin/gestione-avanzata/CategoryIngredientManager.test.tsx
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CategoryIngredientManager from "../../../../src/components/admin/gestione-avanzata/CategoryIngredientManager";

describe("CategoryIngredientManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renderizza le grammature caricate, aggiorna un valore e salva", async () => {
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
          json: async () => ({
            success: true,
            categories: [
              { id: 1, name: "Pizze", slug: "pizze", hasIngredients: true },
              { id: 2, name: "Panini", slug: "panini", hasIngredients: true },
            ],
            ingredients: [
              {
                id: 5,
                name: "Fior di latte",
                price: 1.5,
                isSpecial: false,
                inStock: true,
              },
            ],
            categoryIngredients: [
              { categoryId: 1, ingredientId: 5, quantity: 90 },
            ],
          }),
        });
      }
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<CategoryIngredientManager />);

    const input = await screen.findByLabelText(
      "Quantità per Fior di latte in Pizze"
    );
    expect(input).toHaveValue(90);

    fireEvent.change(input, { target: { value: "110" } });
    fireEvent.click(screen.getByRole("button", { name: "Salva Modifiche" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Modifiche salvate con successo!"
      );
    });
  });

  it("mostra il messaggio di errore se il salvataggio fallisce e gestisce assenza categorie", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() =>
        Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            categories: [
              { id: 1, name: "Pizze", slug: "pizze", hasIngredients: true },
            ],
            ingredients: [
              {
                id: 5,
                name: "Fior di latte",
                price: 1.5,
                isSpecial: false,
                inStock: true,
              },
            ],
            categoryIngredients: [],
          }),
        })
      )
      .mockImplementationOnce(() =>
        Promise.resolve({
          ok: false,
          json: async () => ({ success: false }),
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<CategoryIngredientManager />);

    await screen.findByLabelText("Quantità per Fior di latte in Pizze");
    fireEvent.click(screen.getByRole("button", { name: "Salva Modifiche" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Errore durante il salvataggio."
      );
    });
  });

  it("mostra il messaggio quando non ci sono categorie attive", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        categories: [],
        ingredients: [],
        categoryIngredients: [],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CategoryIngredientManager />);

    expect(
      await screen.findByText(
        "Nessuna categoria trovata con la gestione ingredienti attiva."
      )
    ).toBeInTheDocument();
  });
});