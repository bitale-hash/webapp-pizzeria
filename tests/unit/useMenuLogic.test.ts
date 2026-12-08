// tests/unit/useMenuLogic.test


import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => {
  return {
    useAuth: vi.fn(),
    usePizzeria: vi.fn(),
    useCart: vi.fn(),
    addToCart: vi.fn(),
    updateQuantity: vi.fn(),
    removeFromCart: vi.fn(),
    sendOrder: vi.fn(),
    clearCart: vi.fn(),
    isProductAvailable: vi.fn(),
    fetchMock: vi.fn(),
  };
});

vi.mock("../../src/context/AuthContext", () => ({
  useAuth: mocks.useAuth,
}));

vi.mock("../../src/context/PizzeriaContext", () => ({
  usePizzeria: mocks.usePizzeria,
}));

vi.mock("../../src/context/CartContext", () => ({
  useCart: mocks.useCart,
}));

import { useMenuLogic } from "../../src/hooks/useMenuLogic";

describe("hooks/useMenuLogic - Unit Tests", () => {
  const sampleCategories = [
    { id: 1, name: "Pizze", slug: "pizze", hasIngredients: true },
    { id: 2, name: "Bevande", slug: "bevande", hasIngredients: false },
  ];

  const sampleIngredients = [
    { id: 10, name: "Pomodoro", price: 1, isSpecial: false, inStock: true },
    { id: 11, name: "Tartufo", price: 3.5, isSpecial: true, inStock: true },
    { id: 12, name: "Bufala esaurita", price: 2.5, isSpecial: false, inStock: false },
  ];

  const sampleMenu = [
    {
      id: 101,
      name: "Margherita",
      description: "",
      price: 8,
      category: "pizze",
      categoryId: 1,
      ingredientIds: [10],
    },
    {
      id: 102,
      name: "Pizza Bufala",
      description: "",
      price: 11,
      category: "pizze",
      categoryId: 1,
      ingredientIds: [10, 12],
    },
    {
      id: 103,
      name: "Marinara Sconosciuta",
      description: "",
      price: 7,
      category: "pizze",
      categoryId: 1,
      ingredientIds: [999],
    },
    {
      id: 201,
      name: "Acqua Naturale",
      description: "",
      price: 2,
      category: "bevande",
      categoryId: 2,
      ingredientIds: [],
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});

    mocks.isProductAvailable.mockReturnValue(true);

    mocks.useAuth.mockReturnValue({
      user: { id: "u-1", name: "Giulia", role: "cliente" },
    });

    mocks.usePizzeria.mockReturnValue({
      menu: sampleMenu,
      categories: sampleCategories,
      ingredients: sampleIngredients,
      isProductAvailable: mocks.isProductAvailable,
    });

    mocks.useCart.mockReturnValue({
      cart: [{ id: "c-1", name: "Margherita", price: 8, quantity: 2 }],
      addToCart: mocks.addToCart,
      updateQuantity: mocks.updateQuantity,
      removeFromCart: mocks.removeFromCart,
      totalPrice: 16,
      sendOrder: mocks.sendOrder,
      availablePickupSlots: ["19:30", "20:00"],
      clearCart: mocks.clearCart,
    });

    mocks.fetchMock.mockImplementation((url: string) => {
      if (String(url).includes("/api/product-discounts")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            discounts: [
              {
                id: "disc-pizze",
                name: "Sconto Pizze",
                discountPercent: 25,
                targetType: "CATEGORY",
                targetIds: ["1"],
                daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
                validTo: null,
                bannerText: null,
                isActive: true,
              },
            ],
          }),
        });
      }

      return Promise.resolve({
        ok: true,
        json: async () => ({}),
      });
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("carica gli sconti, filtra i prodotti con ingredienti non disponibili o esauriti e sincronizza pickupTime", async () => {
    mocks.isProductAvailable.mockImplementation((prod) => prod.id !== 103);

    const { result } = renderHook(() => useMenuLogic());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.pickupTime).toBe("19:30");
    expect(result.current.totalCartItemsCount).toBe(2);

    expect(result.current.productsByCategory.pizze.map((p) => p.id)).toEqual([101]);
    expect(result.current.productsByCategory.bevande.map((p) => p.id)).toEqual([201]);

    expect(result.current.availableExtras).toContainEqual({
      id: 11,
      name: "Tartufo ⚠️",
      price: 3.5,
    });
  });

  it("mantiene visibili i prodotti con ingredienti non presenti in ingredientsMap se isProductAvailable è true", async () => {
    const { result } = renderHook(() => useMenuLogic());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.productsByCategory.pizze.map((p) => p.id)).toEqual([101, 103]);
  });

  it("gestisce aggiunta diretta (isNonCustomizable / bevande), personalizzazione e chiamata a vuoto di handleConfirmAddToCart", async () => {
    const { result } = renderHook(() => useMenuLogic());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.handleConfirmAddToCart();
    });
    expect(mocks.addToCart).not.toHaveBeenCalled();

    const margherita = sampleMenu[0];

    await waitFor(() => {
      expect(result.current.getProductPricing(margherita).discountPercent).toBe(25);
    });

    const pricing = result.current.getProductPricing(margherita);
    expect(pricing.discountPercent).toBe(25);
    expect(pricing.finalPrice).toBe(6);

    act(() => {
      result.current.handleProductClick(margherita, true);
    });
    expect(mocks.addToCart).toHaveBeenCalledTimes(1);
    expect(result.current.selectedProduct).toBeNull();

    act(() => {
      result.current.handleProductClick(margherita);
    });
    expect(result.current.selectedProduct?.id).toBe(101);

    act(() => {
      result.current.handleToggleExtra({ id: 11, name: "Tartufo ⚠️", price: 3.5 });
      result.current.setQuantity(2);
      result.current.setNotes("Ben cotta");
    });

    act(() => {
      result.current.handleConfirmAddToCart();
    });

    expect(mocks.addToCart).toHaveBeenLastCalledWith({
      productId: 101,
      name: "Margherita",
      price: 6,
      quantity: 2,
      notes: "Ben cotta",
      extras: [{ id: 11, name: "Tartufo ⚠️", price: 3.5 }],
      categoryId: 1,
    });
    expect(result.current.selectedProduct).toBeNull();

    act(() => {
      result.current.handleProductClick(sampleMenu[3]);
    });
    expect(mocks.addToCart).toHaveBeenCalledTimes(3);
  });

  it("permette di aprire/chiudere le categorie", async () => {
    const { result } = renderHook(() => useMenuLogic());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.openCategories[1]).toBe(true);

    act(() => {
      result.current.toggleCategory(1);
    });

    expect(result.current.openCategories[1]).toBe(false);
  });
});