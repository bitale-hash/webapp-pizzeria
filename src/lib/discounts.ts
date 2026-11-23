// src/lib/discounts.ts

export interface ActiveProductDiscount {
  id: string;
  name: string;
  discountPercent: number;
  targetType: "ALL" | "CATEGORY" | "PRODUCT" | string;
  targetIds: string[];
  daysOfWeek: number[];
  validTo?: string | null;
  bannerText?: string | null;
  isActive: boolean;
}

export interface DiscountableProduct {
  id: number | string;
  price: number | string;
  categoryId?: number | string | null;
}

export interface AppliedDiscountResult {
  originalPrice: number;
  finalPrice: number;
  discountPercent: number;
  discountAmount: number;
  appliedDiscount: ActiveProductDiscount | null;
}

function isDiscountValidNow(discount: ActiveProductDiscount, now: Date = new Date()): boolean {
  if (!discount.isActive) return false;

  if (discount.validTo) {
    // Se arriva come "YYYY-MM-DD", confrontiamo a fine giornata locale
    const endOfDay =
      discount.validTo.length === 10
        ? new Date(`${discount.validTo}T23:59:59.999`)
        : new Date(discount.validTo);

    if (!Number.isNaN(endOfDay.getTime()) && now > endOfDay) {
      return false;
    }
  }

  if (Array.isArray(discount.daysOfWeek) && discount.daysOfWeek.length > 0) {
    const jsDay = now.getDay(); // 0 = Dom, 1 = Lun ... 6 = Sab
    const isoDay = jsDay === 0 ? 7 : jsDay; // 1 = Lun ... 7 = Dom
    if (!discount.daysOfWeek.includes(isoDay)) {
      return false;
    }
  }

  return true;
}

function isDiscountTargetingProduct(
  discount: ActiveProductDiscount,
  product: DiscountableProduct
): boolean {
  const targetIds = Array.isArray(discount.targetIds) ? discount.targetIds.map(String) : [];

  if (discount.targetType === "ALL") return true;

  if (discount.targetType === "CATEGORY") {
    if (product.categoryId === null || product.categoryId === undefined) return false;
    return targetIds.includes(String(product.categoryId));
  }

  if (discount.targetType === "PRODUCT") {
    return targetIds.includes(String(product.id));
  }

  return false;
}

export function calculateProductDiscount(
  product: DiscountableProduct,
  discounts: ActiveProductDiscount[],
  now: Date = new Date()
): AppliedDiscountResult {
  const rawPrice = Number(product.price);
  const originalPrice = Number.isFinite(rawPrice) ? Math.max(0, rawPrice) : 0;

  let bestDiscount: ActiveProductDiscount | null = null;
  let maxPercent = 0;

  for (const d of discounts) {
    if (!isDiscountValidNow(d, now)) continue;
    if (!isDiscountTargetingProduct(d, product)) continue;

    const pct = Number(d.discountPercent) || 0;
    if (pct > maxPercent) {
      maxPercent = pct;
      bestDiscount = d;
    }
  }

  if (!bestDiscount || maxPercent <= 0) {
    return {
      originalPrice,
      finalPrice: originalPrice,
      discountPercent: 0,
      discountAmount: 0,
      appliedDiscount: null,
    };
  }

  const rawDiscount = (originalPrice * maxPercent) / 100;
  const discountAmount = Math.round(rawDiscount * 100) / 100;
  const finalPrice = Math.max(0, Math.round((originalPrice - discountAmount) * 100) / 100);

  return {
    originalPrice,
    finalPrice,
    discountPercent: maxPercent,
    discountAmount,
    appliedDiscount: bestDiscount,
  };
} 