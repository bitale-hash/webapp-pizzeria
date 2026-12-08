//tests/pages/PromoFedeltaPage.test.tsx

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PromoFedeltaPage from "../../src/app/admin/PromoEFedelta/page";

vi.mock(
  "../../src/components/admin/promo-e-fedelta/ProductDiscountsManager",
  () => ({
    ProductDiscountsManager: ({
      initialDiscounts,
    }: {
      initialDiscounts: Array<{ id: string; name: string }>;
    }) => (
      <div data-testid="discounts-manager">
        Sconti caricati: {initialDiscounts.length}
      </div>
    ),
  })
);

vi.mock(
  "../../src/components/admin/promo-e-fedelta/CouponTemplatesManager",
  () => ({
    CouponTemplatesManager: ({
      initialTemplates,
    }: {
      initialTemplates: Array<{ id: string; title: string }>;
    }) => (
      <div data-testid="coupons-manager">
        Coupon caricati: {initialTemplates.length}
      </div>
    ),
  })
);

describe("PromoFedeltaPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carica sconti e coupon iniziali, permette il cambio tab e mostra i dati", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === "/api/product-discounts") {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            data: [{ id: "d-1", name: "Promo Pizze" }],
          }),
        });
      }
      if (url === "/api/coupon-templates") {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            data: [
              { id: "c-1", title: "Buono 5€" },
              { id: "c-2", title: "Buono 10€" },
            ],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      });
    });

    vi.stubGlobal("fetch", fetchMock);

    render(<PromoFedeltaPage />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Caricamento promozioni e coupon..."
    );

    expect(await screen.findByTestId("discounts-manager")).toHaveTextContent(
      "Sconti caricati: 1"
    );

    fireEvent.click(screen.getByRole("tab", { name: /Coupon & Fedeltà/i }));

    expect(screen.getByTestId("coupons-manager")).toHaveTextContent(
      "Coupon caricati: 2"
    );
  });

  it("mostra un alert di errore se il caricamento fallisce", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        success: false,
        error: "Servizio sconti non disponibile",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<PromoFedeltaPage />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Servizio sconti non disponibile"
      );
    });
  });
});