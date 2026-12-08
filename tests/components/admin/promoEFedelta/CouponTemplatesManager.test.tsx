//tests/components/admin/promoEFedelta/CouponTemplatesManager.test.tsx

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CouponTemplatesManager } from "../../../../src/components/admin/promo-e-fedelta/CouponTemplatesManager";
import type { CouponTemplate } from "../../../../src/types/promo";

const PROMO_TEMPLATE: CouponTemplate = {
  id: "tpl-promo-1",
  title: "Bonus Cena 10€",
  description: "Valido su ordini a domicilio",
  discountAmount: 10,
  minOrderAmount: 25,
  validityDays: 14,
  source: "PROMO",
  pointsCost: null,
  inactiveDays: null,
  cooldownDays: null,
  isActive: true,
};

describe("CouponTemplatesManager", () => {
  const onCreate = vi.fn();
  const onToggle = vi.fn();
  const onDelete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("crea un nuovo modello coupon PROMO e invia la campagna broadcast", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          issuedCount: 12,
          totalClients: 20,
          skippedAlreadyAssigned: 8,
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    onCreate.mockResolvedValue(PROMO_TEMPLATE);

    render(
      <CouponTemplatesManager
        initialTemplates={[]}
        onCreate={onCreate}
        onToggle={onToggle}
        onDelete={onDelete}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Promo \/ Evento/i }));
    fireEvent.change(screen.getByLabelText(/Titolo Coupon/i), {
      target: { value: "Bonus Cena 10€" },
    });
    fireEvent.change(screen.getByLabelText(/Descrizione breve/i), {
      target: { value: "Valido su ordini a domicilio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "-10 €" }));

    fireEvent.click(
      screen.getByRole("button", { name: "Crea modello coupon" })
    );

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith({
        title: "Bonus Cena 10€",
        description: "Valido su ordini a domicilio",
        discountAmount: 10,
        minOrderAmount: 20,
        validityDays: 14,
        source: "PROMO",
        pointsCost: null,
        inactiveDays: null,
        cooldownDays: null,
        isActive: true,
      });
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      'Modello coupon "Bonus Cena 10€" creato con successo.'
    );

    fireEvent.click(screen.getByRole("button", { name: "Invia a tutti" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/coupons/promo/broadcast",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ templateId: "tpl-promo-1" }),
        })
      );
      expect(screen.getByRole("status")).toHaveTextContent(
        'Campagna "Bonus Cena 10€" inviata: 12 nuovi coupon assegnati su 20 clienti (già assegnati: 8).'
      );
    });
  });

  it("gestisce toggle ed eliminazione mostrando feedback di errore se l'operazione fallisce", async () => {
    onToggle.mockRejectedValue(new Error("Errore toggle"));
    onDelete.mockResolvedValue(undefined);

    render(
      <CouponTemplatesManager
        initialTemplates={[PROMO_TEMPLATE]}
        onCreate={onCreate}
        onToggle={onToggle}
        onDelete={onDelete}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Disattiva" }));

    await waitFor(() => {
      expect(onToggle).toHaveBeenCalledWith("tpl-promo-1", false);
      expect(screen.getByRole("alert")).toHaveTextContent("Errore toggle");
    });

    fireEvent.click(screen.getByRole("button", { name: "Elimina" }));

    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledWith("tpl-promo-1");
    });

    expect(screen.queryByText("Bonus Cena 10€")).not.toBeInTheDocument();
  });
});