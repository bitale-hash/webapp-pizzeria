//tests/components/client/RewardStoreSection.test.tsx

import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RewardStoreSection from "../../../src/components/client/profilo/RewardStoreSection";
import type { CouponTemplate } from "../../../src/types/promo";

const sampleTemplates: CouponTemplate[] = [
  {
    id: "tpl-1",
    title: "Pizza Omaggio",
    description: "Valida su tutte le pizze classiche",
    pointsCost: 100,
    discountAmount: 8,
    minOrderAmount: 15,
    validityDays: 30,
  } as CouponTemplate,
  {
    id: "tpl-2",
    title: "Sconto 5 Euro",
    description: "",
    pointsCost: 250,
    discountAmount: 5,
    minOrderAmount: 0,
    validityDays: 14,
  } as CouponTemplate,
];

describe("RewardStoreSection", () => {
  const onRedeem = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra il messaggio vuoto quando non ci sono template disponibili", () => {
    render(
      <RewardStoreSection
        points={150}
        rewardTemplates={[]}
        redeemingId={null}
        onRedeem={onRedeem}
      />
    );

    expect(
      screen.getByText("Al momento non ci sono coupon riscattabili con i punti.")
    ).toBeInTheDocument();
  });

  it("abilita solo i premi con punti sufficienti e invoca onRedeem al click", () => {
    render(
      <RewardStoreSection
        points={150}
        rewardTemplates={sampleTemplates}
        redeemingId={null}
        onRedeem={onRedeem}
      />
    );

    expect(screen.getByText("Ti resteranno 50 pt")).toBeInTheDocument();
    expect(screen.getByText("Ti mancano 100 pt")).toBeInTheDocument();

    const buttons = screen.getAllByRole("button", { name: "Riscatta" });
    expect(buttons[0]).toBeEnabled();
    expect(buttons[1]).toBeDisabled();

    fireEvent.click(buttons[0]);
    expect(onRedeem).toHaveBeenCalledTimes(1);
    expect(onRedeem).toHaveBeenCalledWith("tpl-1");
  });

  it("mostra lo stato di riscatto in corso e disabilita i pulsanti durante l'operazione", () => {
    render(
      <RewardStoreSection
        points={300}
        rewardTemplates={sampleTemplates}
        redeemingId="tpl-1"
        onRedeem={onRedeem}
      />
    );

    const activeBtn = screen.getByRole("button", { name: "Riscatto..." });
    expect(activeBtn).toBeDisabled();
    expect(activeBtn).toHaveAttribute("aria-busy", "true");

    const otherBtn = screen.getByRole("button", { name: "Riscatta" });
    expect(otherBtn).toBeDisabled();
  });
});