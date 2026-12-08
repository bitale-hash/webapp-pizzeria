//tests/unit/discounts.test.ts

import { describe, it, expect } from "vitest";
import {
  calculateProductDiscount,
  type ActiveProductDiscount,
  type DiscountableProduct,
} from "../../src/lib/discounts";

const baseProduct: DiscountableProduct = {
  id: 10,
  price: 12.5,
  categoryId: 2,
};

function makeDiscount(
  overrides: Partial<ActiveProductDiscount> = {}
): ActiveProductDiscount {
  return {
    id: "disc-1",
    name: "Promo test",
    discountPercent: 20,
    targetType: "ALL",
    targetIds: [],
    daysOfWeek: [],
    validTo: null,
    isActive: true,
    ...overrides,
  };
}

describe("lib/discounts - Unit Tests", () => {
  it("applica lo sconto migliore tra più sconti validi e arrotonda a 2 decimali", () => {
    const now = new Date("2026-06-03T18:00:00.000Z"); // Mercoledì in ora legale (CEST)
    const discounts: ActiveProductDiscount[] = [
      makeDiscount({ id: "d1", discountPercent: 10, targetType: "ALL" }),
      makeDiscount({
        id: "d2",
        discountPercent: 25,
        targetType: "CATEGORY",
        targetIds: ["2"],
      }),
      makeDiscount({
        id: "d3",
        discountPercent: 15,
        targetType: "PRODUCT",
        targetIds: ["10"],
      }),
    ];

    const res = calculateProductDiscount(baseProduct, discounts, now);

    // 12.50 * 25% = 3.125 -> 3.13; 12.50 - 3.13 = 9.37
    expect(res.originalPrice).toBe(12.5);
    expect(res.discountPercent).toBe(25);
    expect(res.discountAmount).toBe(3.13);
    expect(res.finalPrice).toBe(9.37);
    expect(res.appliedDiscount?.id).toBe("d2");
  });

  it("rispetta i target ALL, CATEGORY e PRODUCT e ignora sconti inattivi o non corrispondenti", () => {
    const now = new Date("2026-06-03T12:00:00.000Z");

    const inactive = makeDiscount({ id: "off", discountPercent: 50, isActive: false });
    const wrongCat = makeDiscount({
      id: "cat-99",
      discountPercent: 30,
      targetType: "CATEGORY",
      targetIds: ["99"],
    });
    const wrongProd = makeDiscount({
      id: "prod-99",
      discountPercent: 40,
      targetType: "PRODUCT",
      targetIds: ["99"],
    });

    const noMatch = calculateProductDiscount(
      baseProduct,
      [inactive, wrongCat, wrongProd],
      now
    );
    expect(noMatch).toEqual({
      originalPrice: 12.5,
      finalPrice: 12.5,
      discountPercent: 0,
      discountAmount: 0,
      appliedDiscount: null,
    });

    const prodMatch = calculateProductDiscount(
      baseProduct,
      [inactive, wrongCat, makeDiscount({ id: "prod-10", discountPercent: 15, targetType: "PRODUCT", targetIds: [10 as unknown as string] })],
      now
    );
    expect(prodMatch.appliedDiscount?.id).toBe("prod-10");
    expect(prodMatch.finalPrice).toBe(10.62);
  });

  it("gestisce daysOfWeek nel fuso Europe/Rome (incluso passaggio di mezzanotte UTC -> CET/CEST)", () => {
    // 2026-06-01 è Lunedì (isoDay = 1).
    // Alle 22:30 UTC del 31 maggio 2026 in Europe/Rome (UTC+2) sono già le 00:30 del 1 giugno (Lunedì).
    const mondayInRome = new Date("2026-05-31T22:30:00.000Z");
    const mondayOnly = makeDiscount({
      id: "mon",
      discountPercent: 20,
      daysOfWeek: [1],
    });

    const res = calculateProductDiscount(baseProduct, [mondayOnly], mondayInRome);
    expect(res.appliedDiscount?.id).toBe("mon");
    expect(res.finalPrice).toBe(10);

    const tuesdayOnly = makeDiscount({
      id: "tue",
      discountPercent: 20,
      daysOfWeek: [2],
    });
    const resTue = calculateProductDiscount(baseProduct, [tuesdayOnly], mondayInRome);
    expect(resTue.appliedDiscount).toBeNull();
  });

  it("gestisce validTo in formato YYYY-MM-DD fino a fine giornata in Europe/Rome", () => {
    const validTo = "2026-12-10"; // Dicembre -> CET (UTC+1), fine giornata = 2026-12-10T22:59:59.999Z
    const discount = makeDiscount({ id: "exp", discountPercent: 10, validTo });

    const beforeEnd = new Date("2026-12-10T22:59:00.000Z");
    const afterEnd = new Date("2026-12-10T23:00:00.001Z");

    expect(calculateProductDiscount(baseProduct, [discount], beforeEnd).appliedDiscount?.id).toBe(
      "exp"
    );
    expect(calculateProductDiscount(baseProduct, [discount], afterEnd).appliedDiscount).toBeNull();
  });

  it("sanitizza prezzi non validi o negativi sul prodotto", () => {
    const discount = makeDiscount({ discountPercent: 20 });

    expect(
      calculateProductDiscount({ id: 1, price: -5, categoryId: null }, [discount])
    ).toEqual({
      originalPrice: 0,
      finalPrice: 0,
      discountPercent: 20,
      discountAmount: 0,
      appliedDiscount: discount,
    });

    expect(
      calculateProductDiscount({ id: 1, price: "non-un-numero", categoryId: null }, [discount])
        .originalPrice
    ).toBe(0);
  });

  it("ignora percentuali non valide o <= 0 e limita oltre il 100%", () => {
    const now = new Date("2026-06-03T12:00:00.000Z");

    const invalidOrZero = [
      makeDiscount({ id: "zero", discountPercent: 0 }),
      makeDiscount({ id: "neg", discountPercent: -15 }),
      makeDiscount({ id: "nan", discountPercent: Number.NaN }),
    ];

    expect(
      calculateProductDiscount({ id: 1, price: 20, categoryId: 1 }, invalidOrZero, now)
    ).toEqual({
      originalPrice: 20,
      finalPrice: 20,
      discountPercent: 0,
      discountAmount: 0,
      appliedDiscount: null,
    });

    const overHundred = makeDiscount({ id: "over", discountPercent: 130 });
    expect(
      calculateProductDiscount({ id: 1, price: 20, categoryId: 1 }, [overHundred], now)
    ).toEqual({
      originalPrice: 20,
      finalPrice: 0,
      discountPercent: 100,
      discountAmount: 20,
      appliedDiscount: overHundred,
    });
  });

  it("gestisce validTo in formato ISO datetime e ignora stringhe di data non valide", () => {
    const invalidDateDiscount = makeDiscount({
      id: "bad-date",
      discountPercent: 10,
      validTo: "not-a-date",
    });
    const isoDiscount = makeDiscount({
      id: "iso-exp",
      discountPercent: 25,
      validTo: "2026-06-03T15:00:00.000Z",
    });

    const beforeIso = new Date("2026-06-03T14:59:59.000Z");
    const afterIso = new Date("2026-06-03T15:00:00.001Z");

    expect(
      calculateProductDiscount(baseProduct, [invalidDateDiscount, isoDiscount], beforeIso)
        .appliedDiscount?.id
    ).toBe("iso-exp");

    expect(
      calculateProductDiscount(baseProduct, [invalidDateDiscount, isoDiscount], afterIso)
        .appliedDiscount?.id
    ).toBe("bad-date");
  });
});