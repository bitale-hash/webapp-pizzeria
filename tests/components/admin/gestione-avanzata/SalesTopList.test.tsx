//tests/components/admin/gestione-avanzata/SalesTopList.test.tsx

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SalesTopList from "../../../../src/components/admin/gestione-avanzata/SalesTopList";

vi.mock(
  "../../../../src/components/gestore/Panoramica/sub-components/PeriodSelector",
  () => ({
    default: ({
      selectedPeriod,
      onSelectPeriod,
    }: {
      selectedPeriod: string;
      onSelectPeriod: (period: string) => void;
    }) => (
      <div>
        <span data-testid="selected-period">{selectedPeriod}</span>
        <button type="button" onClick={() => onSelectPeriod("7days")}>
          7 giorni
        </button>
      </div>
    ),
  })
);

describe("SalesTopList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mostra il loader, rende la classifica formattata e cambia periodo", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("period=7days")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            products: [
              { id: 10, name: "Capricciosa", totalSold: 12, totalRevenue: 114 },
            ],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          success: true,
          products: [
            { id: 1, name: "Margherita", totalSold: 25, totalRevenue: 200 },
            { id: 2, name: "Marinara", totalSold: 10, totalRevenue: 65.5 },
          ],
        }),
      });
    });

    vi.stubGlobal("fetch", fetchMock);

    render(<SalesTopList />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Caricamento statistiche..."
    );

    expect(await screen.findByText("1. Margherita")).toBeInTheDocument();
    expect(screen.getByText("2. Marinara")).toBeInTheDocument();
    expect(screen.getByText("€ 200.00")).toBeInTheDocument();
    expect(screen.getByText("€ 65.50")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "7 giorni" }));

    await waitFor(() => {
      expect(screen.getByText("1. Capricciosa")).toBeInTheDocument();
      expect(screen.getByText("€ 114.00")).toBeInTheDocument();
    });
  });

  it("mostra il messaggio quando non ci sono vendite nel periodo", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, products: [] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<SalesTopList />);

    expect(
      await screen.findByText(
        "Nessuna vendita registrata in questo periodo."
      )
    ).toBeInTheDocument();
  });
});