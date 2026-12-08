//tests/unit/promo-utils.test.ts

import { describe, it, expect } from "vitest";
import {
  isCouponUsed,
  normalizeCoupon,
  normalizeTemplate,
  formatPromoDate,
  getCouponStatus,
  buildCouponTemplatePayload,
  buildProductDiscountPayload,
  getErrorMessage,
} from "../../src/util/promoUtils";

describe("promoUtils - Unit Tests", () => {
  it("identifica correttamente un coupon usato tramite usedAt o usedOrderId", () => {
    expect(isCouponUsed({ usedAt: "2026-11-10T10:00:00Z", usedOrderId: null })).toBe(true);
    expect(isCouponUsed({ usedAt: null, usedOrderId: "ORD-123" })).toBe(true);
    expect(isCouponUsed({ usedAt: null, usedOrderId: null })).toBe(false);
  });

  it("restituisce lo stato corretto per coupon usato, scaduto e disponibile", () => {
    const now = new Date("2026-12-02T12:00:00Z").getTime();

    expect(
      getCouponStatus(
        { usedAt: "2026-12-01T10:00:00Z", expiresAt: "2026-12-31T23:59:59Z" },
        now
      )
    ).toEqual({
      label: "Usato",
      badgeClass: "badge",
      isAvailable: false,
    });

    expect(
      getCouponStatus({ usedAt: null, expiresAt: "2026-12-01T23:59:59Z" }, now)
    ).toEqual({
      label: "Scaduto",
      badgeClass: "badgePending",
      isAvailable: false,
    });

    expect(
      getCouponStatus({ usedAt: null, expiresAt: "2026-12-20T23:59:59Z" }, now)
    ).toEqual({
      label: "Disponibile",
      badgeClass: "badgeAvailable",
      isAvailable: true,
    });
  });

  it("normalizza coupon e template convertendo campi numerici e id", () => {
    const coupon = normalizeCoupon({
      id: 42,
      userId: 9,
      couponTemplateId: 3,
      code: "PIZZA5",
      discountAmount: "5",
      minOrderAmount: "20",
      used_order_id: 77,
    });

    expect(coupon.id).toBe("42");
    expect(coupon.discountAmount).toBe(5);
    expect(coupon.minOrderAmount).toBe(20);
    expect(coupon.usedOrderId).toBe("77");

    const tpl = normalizeTemplate({
      id: 5,
      title: "Sconto 5€",
      discountAmount: "5",
      minOrderAmount: "0",
      validityDays: "30",
      pointsCost: "100",
    });

    expect(tpl.id).toBe("5");
    expect(tpl.pointsCost).toBe(100);
    expect(tpl.validityDays).toBe(30);
  });

  it("costruisce il payload coupon azzerando i campi non pertinenti al source scelto", () => {
    const rewardPayload = buildCouponTemplatePayload({
      title: "  Buono 5€  ",
      description: "  ",
      discountAmount: 5,
      minOrderAmount: 20,
      validityDays: 14,
      source: "REWARD_STORE",
      pointsCost: 250,
      inactiveDays: 30,
      cooldownDays: 90,
    });

    expect(rewardPayload).toEqual({
      title: "Buono 5€",
      description: null,
      discountAmount: 5,
      minOrderAmount: 20,
      validityDays: 14,
      source: "REWARD_STORE",
      pointsCost: 250,
      inactiveDays: null,
      cooldownDays: null,
      isActive: true,
    });

    const reEngagementPayload = buildCouponTemplatePayload({
      title: "Torna a trovarci",
      description: "Sconto recupero",
      discountAmount: -2,
      minOrderAmount: -10,
      validityDays: 0,
      source: "RE_ENGAGEMENT",
      pointsCost: 250,
      inactiveDays: 45,
      cooldownDays: 90,
    });

    expect(reEngagementPayload.discountAmount).toBe(5);
    expect(reEngagementPayload.minOrderAmount).toBe(0);
    expect(reEngagementPayload.validityDays).toBe(14);
    expect(reEngagementPayload.pointsCost).toBeNull();
    expect(reEngagementPayload.inactiveDays).toBe(45);
    expect(reEngagementPayload.cooldownDays).toBe(90);
  });

  it("costruisce il payload sconto prodotto normalizzando giorni, percentuale e targetIds", () => {
    const allMenuPayload = buildProductDiscountPayload({
      name: "  Weekend Pizza  ",
      discountPercent: 120,
      targetType: "ALL",
      targetIds: ["1", "2"],
      daysOfWeek: [7, 5, 5, 0, 9],
      validTo: "2026-12-31",
      bannerText: "  ",
    });

    expect(allMenuPayload).toEqual({
      name: "Weekend Pizza",
      discountPercent: 90,
      targetType: "ALL",
      targetIds: [],
      daysOfWeek: [5, 7],
      timeFrom: null,
      timeTo: null,
      validFrom: null,
      validTo: "2026-12-31",
      bannerText: null,
      isActive: true,
    });
  });

  it("formatta date valide ed estrae messaggi di errore in modo sicuro", () => {
    expect(formatPromoDate(null)).toBe("Nessun dato");
    expect(formatPromoDate("data-non-valida")).toBe("Nessun dato");
    expect(formatPromoDate("2026-12-25T12:00:00Z")).toMatch(/25\/12\/2026/);
    expect(getErrorMessage(new Error("Errore rete"), "Fallback")).toBe("Errore rete");
    expect(getErrorMessage(null, "Fallback")).toBe("Fallback");
  });
});