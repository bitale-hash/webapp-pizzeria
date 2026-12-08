import { describe, it, expect } from "vitest";
import {
  isKnownOrderStatus,
  normalizeOrderStatus,
  isCartItem,
  getOrderItemSummary,
} from "../../src/util/orderTypeGuards";
import type { CartItem, RawOrderItem } from "../../src/types";

describe("orderTypeGuards - Unit Tests", () => {
  it("riconosce solo gli stati ordine validi tramite isKnownOrderStatus", () => {
    expect(isKnownOrderStatus("pending")).toBe(true);
    expect(isKnownOrderStatus("baking")).toBe(true);
    expect(isKnownOrderStatus("completed")).toBe(true);

    expect(isKnownOrderStatus("cancelled")).toBe(false);
    expect(isKnownOrderStatus("")).toBe(false);
    expect(isKnownOrderStatus(null)).toBe(false);
    expect(isKnownOrderStatus(123)).toBe(false);
  });

  it("normalizza gli stati ordine e applica il fallback su valori sconosciuti", () => {
    expect(normalizeOrderStatus("  READY ")).toBe("ready");
    expect(normalizeOrderStatus("unknown_status")).toBe("pending");
    expect(normalizeOrderStatus(undefined, "preparing")).toBe("preparing");
  });

  it("distingue CartItem da RawOrderItem ed estrae correttamente nome, quantità e prezzo", () => {
    const cartItem: CartItem = {
      product: {
        id: 1,
        name: "Diavola",
        description: "Pomodoro, mozzarella, salame piccante",
        price: 8.5,
        category: "Pizze",
        is_available: true,
      },
      quantity: 2,
      customIngredients: [
        { id: 10, name: "Bufala", price: 2.0, is_available: true },
      ],
      notes: "  ben cotta ",
    };

    const rawDbItem: RawOrderItem = {
      product_id: 2,
      name: "Margherita",
      price: 6.0,
      quantity: 3,
      notes: null,
    };

    expect(isCartItem(cartItem)).toBe(true);
    expect(isCartItem(rawDbItem)).toBe(false);

    expect(getOrderItemSummary(cartItem)).toEqual({
      name: "Diavola",
      quantity: 2,
      unitPrice: 10.5,
      notes: "ben cotta",
    });

    expect(getOrderItemSummary(rawDbItem)).toEqual({
      name: "Margherita",
      quantity: 3,
      unitPrice: 6.0,
      notes: null,
    });
  });
});