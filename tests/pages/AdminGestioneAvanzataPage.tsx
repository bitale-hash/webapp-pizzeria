//tests/pages/AdminGestioneAvanzataPage.tsx
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import GestioneAvanzataPage from "../../src/app/admin/gestione-avanzata/page";

describe("GestioneAvanzataPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renderizza tutte le sezioni principali e carica i dati dei widget", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.startsWith("/api/stats/financial-summary")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            summary: {
              totalRevenue: 2400,
              totalEstimatedCost: 600,
              netProfit: 1800,
              totalOrders: 80,
            },
          }),
        });
      }

      if (url.startsWith("/api/stats/top-products")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            products: [
              { id: 1, name: "Margherita", totalSold: 50, totalRevenue: 400 },
            ],
          }),
        });
      }

      if (url.startsWith("/api/category-ingredients")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            categories: [
              { id: 1, name: "Pizze", slug: "pizze", hasIngredients: true },
            ],
            ingredients: [
              {
                id: 10,
                name: "Pomodoro",
                price: 1,
                isSpecial: false,
                inStock: true,
              },
            ],
            categoryIngredients: [
              { categoryId: 1, ingredientId: 10, quantity: 80 },
            ],
          }),
        });
      }

      if (url === "/api/calendar") {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, exceptions: [] }),
        });
      }

      if (url === "/api/settings") {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, settings: {} }),
        });
      }

      return Promise.resolve({
        ok: true,
        json: async () => ({ success: true }),
      });
    });

    vi.stubGlobal("fetch", fetchMock);

    render(<GestioneAvanzataPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Gestione Avanzata" })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Calendario Aperture & Chiusure",
      })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("80 Ordini")).toBeInTheDocument();
      expect(screen.getByText("1. Margherita")).toBeInTheDocument();
      expect(
        screen.getByLabelText("Quantità per Pomodoro in Pizze")
      ).toHaveValue(80);
    });
  });
});