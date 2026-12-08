////tests/components/admin/gestione-avanzata/CategoryTabs.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CategoryTabs from "../../../../src/components/admin/gestione-avanzata/sub-components/CategoryTabs";
import type { Category } from "../../../../src/components/admin/gestione-avanzata/sub-components/CategoryIngredientsList";

const CATEGORIES: Category[] = [
  { id: 1, name: "Pizze Classiche", slug: "pizze-classiche", hasIngredients: true },
  { id: 2, name: "Pizze Speciali", slug: "pizze-speciali", hasIngredients: true },
  { id: 3, name: "Bibite", slug: "bibite", hasIngredients: false },
];

describe("CategoryTabs", () => {
  const onSelectTab = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("evidenzia il tab attivo con aria-selected='true' e propaga la selezione di un'altra categoria", () => {
    render(
      <CategoryTabs
        categories={CATEGORIES}
        activeTab={1}
        onSelectTab={onSelectTab}
      />
    );

    const classicTab = screen.getByRole("tab", { name: /Pizze Classiche/i });
    const specialTab = screen.getByRole("tab", { name: /Pizze Speciali/i });

    expect(classicTab).toHaveAttribute("aria-selected", "true");
    expect(specialTab).toHaveAttribute("aria-selected", "false");

    fireEvent.click(specialTab);
    expect(onSelectTab).toHaveBeenCalledWith(2);
  });

  it("gestisce correttamente activeTab null senza selezionare alcun tab", () => {
    render(
      <CategoryTabs
        categories={CATEGORIES}
        activeTab={null}
        onSelectTab={onSelectTab}
      />
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(3);
    tabs.forEach((tab) => {
      expect(tab).toHaveAttribute("aria-selected", "false");
    });
  });
});