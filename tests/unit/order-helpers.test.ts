//tests/unit/order-helpers.test.ts
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";

vi.mock("@/src/app/showOrders.module.css", () => ({
  default: {
    orderNumberBadge: "orderNumberBadge",
    orderNumberFallback: "orderNumberFallback",
  },
}));

vi.mock("@/app/showOrders.module.css", () => ({
  default: {
    orderNumberBadge: "orderNumberBadge",
    orderNumberFallback: "orderNumberFallback",
  },
}));

import {
  getStableColorForOrder,
  formatDateTime,
  renderItemText,
  renderOrderNumberOnly,
} from "../../src/util/orderHelpers";

describe("orderHelpers unit tests", () => {
  it("restituisce lo stesso colore hsla per lo stesso id ordine", () => {
    const c1 = getStableColorForOrder("20261201-1830-001");
    const c2 = getStableColorForOrder("20261201-1830-001");
    const c3 = getStableColorForOrder("20261201-1830-002");

    expect(c1).toBe(c2);
    expect(c1).toMatch(/^hsla\(\d+, 70%, 25%, 0\.85\)$/);
    expect(c1).not.toBe(c3);
  });

  it("formatta data dall'id a 8 cifre e ora troncando i secondi", () => {
    expect(formatDateTime("20261201-1830-012", "20:15:45")).toBe("01/12/2026 20:15");
    expect(formatDateTime("20261201-1830-012", "")).toBe("01/12/2026");
    expect(formatDateTime("senza-data", "19:30:00")).toBe("19:30");
  });

  it("formatta correttamente il testo dell'articolo con extra (JSON o array) e note", () => {
    expect(renderItemText("Margherita")).toBe("Margherita");
    expect(renderItemText({ formatted: "2x Diavola" })).toBe("2x Diavola");

    expect(
      renderItemText({
        name: "Capricciosa",
        quantity: 2,
        selectedExtras: JSON.stringify([{ name: "Bufala" }, { title: "Olive" }]),
        notes: "Ben cotta",
      })
    ).toBe("2x Capricciosa (Extra: Bufala, Olive) [Note: Ben cotta]");

    expect(
      renderItemText({
        product: { name: "Marinara" },
        extras: ["Origano", "Aglio"],
      })
    ).toBe("1x Marinara (Extra: Origano, Aglio)");
  });

  it("genera il badge del numero ordine quando l'id ha almeno 3 parti", () => {
    const el = renderOrderNumberOnly("20261201-1830-042");
    expect(el.type).toBe("span");

    const { container } = render(el);
    expect(container.querySelector("span")?.textContent).toBe("#42");
  });
});