//tests/components/admin/gestione-avanzata/FinancialSummary.test.tsx
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import FinancialSummary from "../../../../src/components/admin/gestione-avanzata/FinancialSummary";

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

describe("FinancialSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mostra il loader, rende le metriche formattate e aggiorna al cambio periodo", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("period=7days")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            summary: {
              totalRevenue: 500,
              totalEstimatedCost: 150,
              netProfit: 350,
              totalOrders: 20,
            },
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          success: true,
          summary: {
            totalRevenue: 1800,
            totalEstimatedCost: 520.5,
            netProfit: 1279.5,
            totalOrders: 72,
          },
        }),
      });
    });

    vi.stubGlobal("fetch", fetchMock);

    render(<FinancialSummary />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Calcolo dati finanziari..."
    );

    expect(await screen.findByText("72 Ordini")).toBeInTheDocument();
    expect(screen.getByText("€ 1800.00")).toBeInTheDocument();
    expect(screen.getByText("€ 520.50")).toBeInTheDocument();
    expect(screen.getByText("€ 1279.50")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "7 giorni" }));

    await waitFor(() => {
      expect(screen.getByText("20 Ordini")).toBeInTheDocument();
      expect(screen.getByText("€ 500.00")).toBeInTheDocument();
      expect(screen.getByText("€ 350.00")).toBeInTheDocument();
    });
  });

  it("mostra il messaggio quando non ci sono dati disponibili", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: false, summary: null }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<FinancialSummary />);

    expect(
      await screen.findByText(
        "Nessun dato disponibile per il periodo selezionato."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Bilancio")).toBeInTheDocument();
  });
});