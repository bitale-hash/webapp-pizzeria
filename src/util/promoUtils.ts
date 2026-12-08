// src/util/promoUtils.ts

import type {
  CouponSource,
  CouponTemplate,
  CreateCouponTemplateInput,
  CreateProductDiscountInput,
  ProductTargetType,
  UserCoupon,
} from "../types/promo";

export interface NormalizedUserCoupon extends UserCoupon {
  usedOrderId?: string | null;
}

export interface CouponStatusInfo {
  label: "Usato" | "Scaduto" | "Disponibile";
  badgeClass: "badge" | "badgePending" | "badgeAvailable";
  isAvailable: boolean;
}

export function isCouponUsed(
  coupon: Pick<NormalizedUserCoupon, "usedAt" | "usedOrderId">
): boolean {
  return Boolean(coupon.usedAt || coupon.usedOrderId);
}

export function normalizeCoupon(raw: unknown): NormalizedUserCoupon {
  const c = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rawUsedOrderId = c.usedOrderId ?? c.used_order_id ?? null;

  return {
    ...(c as unknown as UserCoupon),
    id: String(c.id ?? ""),
    userId: String(c.userId ?? ""),
    couponTemplateId: String(c.couponTemplateId ?? ""),
    discountAmount: Number(c.discountAmount ?? 0) || 0,
    minOrderAmount: Number(c.minOrderAmount ?? 0) || 0,
    expiresAt: typeof c.expiresAt === "string" ? c.expiresAt : null,
    usedAt: typeof c.usedAt === "string" ? c.usedAt : null,
    usedOrderId: rawUsedOrderId ? String(rawUsedOrderId) : null,
    createdAt: typeof c.createdAt === "string" ? c.createdAt : "",
    code: String(c.code ?? ""),
  };
}

export function normalizeTemplate(raw: unknown): CouponTemplate {
  const t = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rawPointsCost = t.pointsCost;

  return {
    ...(t as unknown as CouponTemplate),
    id: String(t.id ?? ""),
    title: String(t.title ?? ""),
    discountAmount: Number(t.discountAmount ?? 0) || 0,
    minOrderAmount: Number(t.minOrderAmount ?? 0) || 0,
    validityDays: Number(t.validityDays ?? 14) || 14,
    pointsCost:
      rawPointsCost !== null && rawPointsCost !== undefined && rawPointsCost !== ""
        ? Number(rawPointsCost)
        : null,
  };
}

export function formatPromoDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "Nessun dato";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Nessun dato";
  return d.toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function getCouponStatus(
  coupon: Pick<NormalizedUserCoupon, "usedAt" | "usedOrderId" | "expiresAt">,
  nowMs: number = Date.now()
): CouponStatusInfo {
  if (isCouponUsed(coupon)) {
    return {
      label: "Usato",
      badgeClass: "badge",
      isAvailable: false,
    };
  }

  if (coupon.expiresAt) {
    const expiresMs = new Date(coupon.expiresAt).getTime();
    if (!Number.isNaN(expiresMs) && expiresMs < nowMs) {
      return {
        label: "Scaduto",
        badgeClass: "badgePending",
        isAvailable: false,
      };
    }
  }

  return {
    label: "Disponibile",
    badgeClass: "badgeAvailable",
    isAvailable: true,
  };
}

export function buildCouponTemplatePayload(input: {
  title: string;
  description: string;
  discountAmount: number;
  minOrderAmount: number;
  validityDays: number;
  source: CouponSource;
  pointsCost: number;
  inactiveDays: number;
  cooldownDays: number;
}): CreateCouponTemplateInput {
  return {
    title: input.title.trim(),
    description: input.description.trim() || null,
    discountAmount:
      Number.isFinite(input.discountAmount) && input.discountAmount > 0
        ? input.discountAmount
        : 5,
    minOrderAmount:
      Number.isFinite(input.minOrderAmount) && input.minOrderAmount >= 0
        ? input.minOrderAmount
        : 0,
    validityDays:
      Number.isFinite(input.validityDays) && input.validityDays > 0
        ? Math.floor(input.validityDays)
        : 14,
    source: input.source,
    pointsCost: input.source === "REWARD_STORE" ? input.pointsCost : null,
    inactiveDays: input.source === "RE_ENGAGEMENT" ? input.inactiveDays : null,
    cooldownDays: input.source === "RE_ENGAGEMENT" ? input.cooldownDays : null,
    isActive: true,
  };
}

export function buildProductDiscountPayload(input: {
  name: string;
  discountPercent: number;
  targetType: ProductTargetType;
  targetIds: string[];
  daysOfWeek: number[];
  validTo: string;
  bannerText: string;
}): CreateProductDiscountInput {
  const normalizedDays = Array.from(
    new Set(input.daysOfWeek.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))
  ).sort((a, b) => a - b);

  return {
    name: input.name.trim(),
    discountPercent:
      Number.isFinite(input.discountPercent) && input.discountPercent > 0
        ? Math.min(90, input.discountPercent)
        : 15,
    targetType: input.targetType,
    targetIds: input.targetType === "ALL" ? [] : Array.from(new Set(input.targetIds)),
    daysOfWeek: normalizedDays,
    timeFrom: null,
    timeTo: null,
    validFrom: null,
    validTo: input.validTo.trim() || null,
    bannerText: input.bannerText.trim() || null,
    isActive: true,
  };
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  return fallback;
}