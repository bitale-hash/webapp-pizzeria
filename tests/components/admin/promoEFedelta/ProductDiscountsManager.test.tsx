//tests/components/admin/promoEFedelta/ProductDiscountsManager.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProductDiscountsManager } from "../../../../src/components/admin/promo-e-fedelta/ProductDiscountsManager";
import type { ProductDiscount } from "../../../../src/types/promo";

const mocks = vi.hoisted(() => ({
  fetchMenu: vi.fn(),
  usePizzeria: vi.fn(),
}));

vi.mock("../../../../src/context/PizzeriaContext", () => ({
  usePizzeria: () => mocks.usePizzeria(),
}));

const INITIAL_DISCOUNT: ProductDiscount = {
  id: "disc-1",
  name: "Venerdì Pizze",
  discountPercent: 20,
  targetType: "CATEGORY",
  targetIds: ["cat-1"],
  daysOfWeek: [5],
  validTo: null,
  bannerText: null,
  isActive: true,
};

describe("ProductDiscountsManager", () => {
  const onCreate = vi.fn();
  const onToggle = vi.fn();
  const onDelete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.usePizzeria.mockReturnValue({
      categories: [
        { id: "cat-1", name: "Pizze Classiche" },
        { id: "cat-2", name: "Pizze Speciali" },
      ],
      menu: [
        { id: "prod-1", name: "Margherita", price: 6.5 },
        { id: "prod-2", name: "Diavola", price: 7.5 },
      ],
      fetchMenu: mocks.fetchMenu,
    });
  });

  it("crea un nuovo sconto su categoria selezionata e reimposta il form", async () => {
    onCreate.mockResolvedValue({
      id: "disc-2",
      name: "Promo Classiche",
      discountPercent: 20,
      targetType: "CATEGORY",
      targetIds: ["cat-1"],
      daysOfWeek: [2],
      validTo: "2026-12-31",
      bannerText: "Martedì convenienza",
      isActive: true,
    });

    render(
      <ProductDiscountsManager
        initialDiscounts={[]}
        onCreate={onCreate}
        onToggle={onToggle}
        onDelete={onDelete}
      />
    );

    const nameInput = screen.getByLabelText(/Nome promozione/i);
    fireEvent.change(nameInput, { target: { value: "Promo Classiche" } });

    fireEvent.change(screen.getByLabelText(/Banner promozionale/i), {
      target: { value: "Martedì convenienza" },
    });

    fireEvent.click(screen.getByRole("button", { name: "-20%" }));
    fireEvent.click(screen.getByRole("button", { name: "+ Pizze Classiche" }));
    fireEvent.click(screen.getByRole("button", { name: "Mar" }));
    fireEvent.change(screen.getByLabelText(/Valido fino a/i), {
      target: { value: "2026-12-31" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Pubblica sconto prodotto" })
    );

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith({
        name: "Promo Classiche",
        discountPercent: 20,
        targetType: "CATEGORY",
        targetIds: ["cat-1"],
        daysOfWeek: [2],
        validFrom: null,
        validTo: "2026-12-31",
        timeFrom: null,
        timeTo: null,
        bannerText: "Martedì convenienza",
        isActive: true,
      });
    });

    expect(await screen.findByText("Promo Classiche")).toBeInTheDocument();
    expect(nameInput).toHaveValue("");
  });

  it("gestisce attivazione/disattivazione ed eliminazione di uno sconto esistente", async () => {
    onToggle.mockResolvedValue(undefined);
    onDelete.mockResolvedValue(undefined);

    render(
      <ProductDiscountsManager
        initialDiscounts={[INITIAL_DISCOUNT]}
        onCreate={onCreate}
        onToggle={onToggle}
        onDelete={onDelete}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Disattiva" }));
    await waitFor(() => {
      expect(onToggle).toHaveBeenCalledWith("disc-1", false);
    });
    expect(screen.getByText("Spento")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Elimina" }));
    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledWith("disc-1");
    });
    expect(screen.queryByText("Venerdì Pizze")).not.toBeInTheDocument();
  });
});