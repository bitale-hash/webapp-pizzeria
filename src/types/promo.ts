 
// src/types/promo.ts

export type ProductTargetType = "ALL" | "CATEGORY" | "PRODUCT";

export interface ProductDiscount {
  id: string;
  name: string;
  discountPercent: number; // sempre in % (es. 15)
  targetType: ProductTargetType;
  targetIds?: string[]; // IDs selezionati quando targetType è CATEGORY o PRODUCT
  daysOfWeek: number[]; // 1=Lun ... 7=Dom (vuoto = tutti i giorni)
  timeFrom?: string | null;
  timeTo?: string | null;
  validFrom?: string | null;
  validTo?: string | null;
  bannerText?: string | null;
  isActive: boolean;
}

export type CreateProductDiscountInput = Omit<ProductDiscount, "id">;

export type CouponSource = "REWARD_STORE" | "RE_ENGAGEMENT" | "PROMO";

export interface CouponTemplate {
  id: string;
  title: string;
  description?: string | null;
  discountAmount: number; // sempre in € (es. 5)
  minOrderAmount: number; // spesa minima (0 = nessuna)
  validityDays: number; // giorni di durata dal momento in cui l'utente lo ottiene
  source: CouponSource;
  // Campi condizionali in base a `source`
  pointsCost?: number | null; // usato se source === "REWARD_STORE"
  inactiveDays?: number | null; // usato se source === "RE_ENGAGEMENT"
  cooldownDays?: number | null; // usato se source === "RE_ENGAGEMENT"
  isActive: boolean;
}

export type CreateCouponTemplateInput = Omit<CouponTemplate, "id">;

export interface SelectOption {
  id: string;
  label: string;
  price?: number;
}

export interface UserCouponTemplateSummary {
  id: string;
  title: string;
  description?: string | null;
  source: CouponSource;
}

export interface UserCoupon {
  id: string;
  userId: string;
  couponTemplateId: string;
  code: string;
  discountAmount: number;
  minOrderAmount: number;
  expiresAt?: string | null;
  usedAt?: string | null;
  usedOrderId?: string | null;
  createdAt: string;
  couponTemplate?: UserCouponTemplateSummary;
}