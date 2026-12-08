//tests/components/admin/gestione-avanzata/CategoryIngredientsList.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CategoryIngredientsList, {
  type Category,
  type Ingredient,
} from "../../../../src/components/admin/gestione-avanzata/sub-components/CategoryIngredientsList";

const ACTIVE_CATEGORY: Category = {
  id: 3,
  name: "Pizze Classiche",
  slug: "pizze-classiche",
  hasIngredients: true,
};

const SAMPLE_INGREDIENTS: Ingredient[] = [
  { id: 10, name: "Mozzarella", price: 1.5, isSpecial: false, inStock: true },
  { id: 11, name: "Pomodoro", price: 1.0, isSpecial: false, inStock: true },
];

describe("CategoryIngredientsList", () => {
  const onQuantityChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra categoria attiva, conteggio ingredienti e propaga la modifica quantità", () => {
    render(
      <CategoryIngredientsList
        activeCategory={ACTIVE_CATEGORY}
        ingredients={SAMPLE_INGREDIENTS}
        quantities={{ "3-10": 120 }}
        onQuantityChange={onQuantityChange}
      />
    );

    expect(screen.getByText("Pizze Classiche")).toBeInTheDocument();
    expect(screen.getByText("2 ingredienti totali")).toBeInTheDocument();

    const mozzarellaInput = screen.getByLabelText(
      "Quantità per Mozzarella in Pizze Classiche"
    );
    const pomodoroInput = screen.getByLabelText(
      "Quantità per Pomodoro in Pizze Classiche"
    );

    expect(mozzarellaInput).toHaveValue(120);
    expect(pomodoroInput).toHaveValue(null);

    fireEvent.change(pomodoroInput, { target: { value: "85.5" } });
    expect(onQuantityChange).toHaveBeenCalledWith(3, 11, "85.5");
  });

  it("mostra un messaggio quando la categoria non ha ingredienti", () => {
    render(
      <CategoryIngredientsList
        activeCategory={ACTIVE_CATEGORY}
        ingredients={[]}
        quantities={{}}
        onQuantityChange={onQuantityChange}
      />
    );

    expect(screen.getByText("0 ingredienti totali")).toBeInTheDocument();
    expect(
      screen.getByText("Nessun ingrediente disponibile per questa categoria.")
    ).toBeInTheDocument();
  });
});