 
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

const ROME_WEEKDAY_TO_ISO: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

function getRomeDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const weekdayShort = parts.find((p) => p.type === "weekday")?.value ?? "Mon";

  return {
    dateStr: `${year}-${month}-${day}`,
    isoDay: ROME_WEEKDAY_TO_ISO[weekdayShort] ?? 1,
  };
}

function getRomeEndOfDay(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // Calcola l'offset effettivo di Europe/Rome (es. +01:00 o +02:00) per quel giorno
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const romeParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(utcNoon);

  const rYear = Number(romeParts.find((p) => p.type === "year")?.value);
  const rMonth = Number(romeParts.find((p) => p.type === "month")?.value);
  const rDay = Number(romeParts.find((p) => p.type === "day")?.value);
  const rHour = Number(romeParts.find((p) => p.type === "hour")?.value);
  const rMinute = Number(romeParts.find((p) => p.type === "minute")?.value);

  const romeMinutes = rHour * 60 + rMinute;
  const utcMinutes = 12 * 60;
  let offsetMinutes = romeMinutes - utcMinutes;

  const romeAsUtc = Date.UTC(rYear, rMonth - 1, rDay);
  const targetAsUtc = Date.UTC(year, month - 1, day);
  if (romeAsUtc > targetAsUtc) offsetMinutes += 24 * 60;
  if (romeAsUtc < targetAsUtc) offsetMinutes -= 24 * 60;

  // 23:59:59.999 in Europe/Rome convertito nel corrispondente istante UTC
  const localEndMs = Date.UTC(year, month - 1, day, 23, 59, 59, 999);
  return new Date(localEndMs - offsetMinutes * 60 * 1000);
}

function parseDiscountValidTo(validTo: string): Date | null {
  const trimmed = validTo.trim();
  if (!trimmed) return null;

  const parsed =
    trimmed.length === 10 ? getRomeEndOfDay(trimmed) : new Date(trimmed);

  if (!parsed || Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function isDiscountValidNow(
  discount: ActiveProductDiscount,
  now: Date = new Date()
): boolean {
  if (!discount.isActive) return false;

  const romeNow = getRomeDateParts(now);

  if (discount.validTo) {
    const endDate = parseDiscountValidTo(discount.validTo);
    if (endDate && now > endDate) {
      return false;
    }
  }

  if (Array.isArray(discount.daysOfWeek) && discount.daysOfWeek.length > 0) {
    if (!discount.daysOfWeek.includes(romeNow.isoDay)) {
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

    const rawPct = Number(d.discountPercent);
    if (!Number.isFinite(rawPct) || rawPct <= 0) continue;

    const pct = Math.min(100, rawPct);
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