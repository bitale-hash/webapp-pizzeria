//tests/unit/usePromoFedelta.test.ts

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { usePromoFedelta } from "../../src/hooks/usePromoFedelta";
import type {
  CouponTemplate,
  ProductDiscount,
} from "../../src/types/promo";

const SAMPLE_DISCOUNT: ProductDiscount = {
  id: "disc-1",
  name: "Martedì Pizze",
  discountPercent: 15,
  targetType: "CATEGORY",
  targetIds: ["cat-1"],
  daysOfWeek: [2],
  validFrom: null,
  validTo: null,
  timeFrom: null,
  timeTo: null,
  bannerText: "Solo martedì -15%",
  isActive: true,
};

const SAMPLE_COUPON: CouponTemplate = {
  id: "tpl-1",
  title: "Buono 5€",
  description: "Valido su ordini minimi 20€",
  discountAmount: 5,
  minOrderAmount: 20,
  validityDays: 14,
  source: "REWARD_STORE",
  pointsCost: 250,
  inactiveDays: null,
  cooldownDays: null,
  isActive: true,
};

describe("usePromoFedelta", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carica sconti e coupon iniziali e permette il cambio tab", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === "/api/product-discounts") {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, data: [SAMPLE_DISCOUNT] }),
        });
      }
      if (url === "/api/coupon-templates") {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, data: [SAMPLE_COUPON] }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      });
    });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => usePromoFedelta());

    await waitFor(() => {
      expect(result.current.loadingData).toBe(false);
    });

    expect(result.current.discounts).toEqual([SAMPLE_DISCOUNT]);
    expect(result.current.coupons).toEqual([SAMPLE_COUPON]);
    expect(result.current.errorMsg).toBeNull();
    expect(result.current.activeTab).toBe("products");

    act(() => {
      result.current.setActiveTab("coupons");
    });

    expect(result.current.activeTab).toBe("coupons");
  });

  it("gestisce creazione, toggle ed eliminazione di sconti e coupon", async () => {
    const createdDiscount: ProductDiscount = {
      ...SAMPLE_DISCOUNT,
      id: "disc-2",
      name: "Promo Venerdì",
    };
    const createdCoupon: CouponTemplate = {
      ...SAMPLE_COUPON,
      id: "tpl-2",
      title: "Buono 10€",
      discountAmount: 10,
    };

    const fetchMock = vi.fn().mockImplementation(
      (url: string, init?: RequestInit) => {
        if (url === "/api/product-discounts" && !init?.method) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, data: [SAMPLE_DISCOUNT] }),
          });
        }
        if (url === "/api/coupon-templates" && !init?.method) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, data: [SAMPLE_COUPON] }),
          });
        }
        if (url === "/api/product-discounts" && init?.method === "POST") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, data: createdDiscount }),
          });
        }
        if (
          url === "/api/product-discounts/disc-1" &&
          init?.method === "PATCH"
        ) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true }),
          });
        }
        if (
          url === "/api/product-discounts/disc-1" &&
          init?.method === "DELETE"
        ) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true }),
          });
        }
        if (url === "/api/coupon-templates" && init?.method === "POST") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, data: createdCoupon }),
          });
        }
        if (
          url === "/api/coupon-templates/tpl-1" &&
          init?.method === "PATCH"
        ) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true }),
          });
        }
        if (
          url === "/api/coupon-templates/tpl-1" &&
          init?.method === "DELETE"
        ) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true }),
        });
      }
    );

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => usePromoFedelta());

    await waitFor(() => {
      expect(result.current.loadingData).toBe(false);
    });

    await act(async () => {
      await result.current.handleCreateDiscount({
        name: "Promo Venerdì",
        discountPercent: 15,
        targetType: "CATEGORY",
        targetIds: ["cat-1"],
        daysOfWeek: [2],
        validFrom: null,
        validTo: null,
        timeFrom: null,
        timeTo: null,
        bannerText: "Solo martedì -15%",
        isActive: true,
      });
    });
    expect(result.current.discounts[0]?.id).toBe("disc-2");

    await act(async () => {
      await result.current.handleToggleDiscount("disc-1", false);
    });
    expect(
      result.current.discounts.find((d) => d.id === "disc-1")?.isActive
    ).toBe(false);

    await act(async () => {
      await result.current.handleDeleteDiscount("disc-1");
    });
    expect(
      result.current.discounts.some((d) => d.id === "disc-1")
    ).toBe(false);

    await act(async () => {
      await result.current.handleCreateCoupon({
        title: "Buono 10€",
        description: "Valido su ordini minimi 20€",
        discountAmount: 10,
        minOrderAmount: 20,
        validityDays: 14,
        source: "REWARD_STORE",
        pointsCost: 250,
        inactiveDays: null,
        cooldownDays: null,
        isActive: true,
      });
    });
    expect(result.current.coupons[0]?.id).toBe("tpl-2");

    await act(async () => {
      await result.current.handleToggleCoupon("tpl-1", false);
    });
    expect(
      result.current.coupons.find((c) => c.id === "tpl-1")?.isActive
    ).toBe(false);

    await act(async () => {
      await result.current.handleDeleteCoupon("tpl-1");
    });
    expect(result.current.coupons.some((c) => c.id === "tpl-1")).toBe(false);
  });

  it("imposta errorMsg e rilancia l'errore se una mutazione fallisce", async () => {
    const fetchMock = vi.fn().mockImplementation(
      (url: string, init?: RequestInit) => {
        if (url === "/api/product-discounts" && !init?.method) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, data: [] }),
          });
        }
        if (url === "/api/coupon-templates" && !init?.method) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, data: [] }),
          });
        }
        return Promise.resolve({
          ok: false,
          json: async () => ({
            success: false,
            error: "Errore salvataggio sconto",
          }),
        });
      }
    );

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => usePromoFedelta());

    await waitFor(() => {
      expect(result.current.loadingData).toBe(false);
    });

    let caughtError: unknown = null;
    await act(async () => {
      await result.current
        .handleCreateDiscount({
          name: "Test Errore",
          discountPercent: 10,
          targetType: "ALL",
          targetIds: [],
          daysOfWeek: [],
          validFrom: null,
          validTo: null,
          timeFrom: null,
          timeTo: null,
          bannerText: null,
          isActive: true,
        })
        .catch((err: unknown) => {
          caughtError = err;
        });
    });

    expect(caughtError).toBeInstanceOf(Error);
    expect((caughtError as Error).message).toBe("Errore salvataggio sconto");
    expect(result.current.errorMsg).toBe("Errore salvataggio sconto");
  });
});