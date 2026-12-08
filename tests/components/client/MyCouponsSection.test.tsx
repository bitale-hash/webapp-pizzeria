//tests/components/client/MyCouponsSection.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import MyCouponsSection from "../../../src/components/client/profilo/MyCouponsSection";
import type { NormalizedUserCoupon } from "../../../src/util/promoUtils";

const sampleCoupons: NormalizedUserCoupon[] = [
  {
    id: "cpn-1",
    code: "PIZZA10",
    discountAmount: 5,
    minOrderAmount: 20,
    expiresAt: "2026-12-31T00:00:00.000Z",
    usedAt: null,
    usedOrderId: null,
    couponTemplate: { title: "Sconto 5€ Pizze" },
  } as unknown as NormalizedUserCoupon,
  {
    id: "cpn-2",
    code: "VIP2025",
    discountAmount: 10,
    minOrderAmount: 0,
    expiresAt: null,
    usedAt: "2026-05-10T18:00:00.000Z",
    usedOrderId: "ORD-99",
    couponTemplate: { title: "VIP 10€" },
  } as unknown as NormalizedUserCoupon,
];

describe("MyCouponsSection", () => {
  const onFilterChange = vi.fn();
  const onCopyCode = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra i coupon filtrati, permette di cambiare filtro e di copiare il codice disponibile", () => {
    render(
      <MyCouponsSection
        allCoupons={sampleCoupons}
        unusedCoupons={[sampleCoupons[0]]}
        usedCoupons={[sampleCoupons[1]]}
        filteredCoupons={[sampleCoupons[0]]}
        couponFilter="unused"
        copiedCode={null}
        onFilterChange={onFilterChange}
        onCopyCode={onCopyCode}
      />
    );

    expect(screen.getByText("I miei coupon (2)")).toBeInTheDocument();
    expect(screen.getByText("Sconto 5€ Pizze")).toBeInTheDocument();
    expect(screen.getByText("PIZZA10")).toBeInTheDocument();

    const copyBtn = screen.getByRole("button", { name: "Copia" });
    fireEvent.click(copyBtn);
    expect(onCopyCode).toHaveBeenCalledTimes(1);
    expect(onCopyCode).toHaveBeenCalledWith("PIZZA10");

    fireEvent.click(screen.getByRole("button", { name: "Usati (1)" }));
    expect(onFilterChange).toHaveBeenCalledWith("used");

    fireEvent.click(screen.getByRole("button", { name: "Tutti (2)" }));
    expect(onFilterChange).toHaveBeenCalledWith("all");
  });

  it("mostra 'Copiato!' sul codice copiato e il dettaglio dell'ordine per i coupon usati", () => {
    render(
      <MyCouponsSection
        allCoupons={sampleCoupons}
        unusedCoupons={[sampleCoupons[0]]}
        usedCoupons={[sampleCoupons[1]]}
        filteredCoupons={sampleCoupons}
        couponFilter="all"
        copiedCode="PIZZA10"
        onFilterChange={onFilterChange}
        onCopyCode={onCopyCode}
      />
    );

    expect(screen.getByRole("button", { name: "Copiato!" })).toBeInTheDocument();
    expect(screen.getByText("ORD-99")).toBeInTheDocument();
  });

  it("mostra il messaggio vuoto appropriato quando non ci sono coupon nel filtro attivo", () => {
    render(
      <MyCouponsSection
        allCoupons={[]}
        unusedCoupons={[]}
        usedCoupons={[]}
        filteredCoupons={[]}
        couponFilter="used"
        copiedCode={null}
        onFilterChange={onFilterChange}
        onCopyCode={onCopyCode}
      />
    );

    expect(
      screen.getByText("Non hai ancora coupon utilizzati.")
    ).toBeInTheDocument();
  });
});