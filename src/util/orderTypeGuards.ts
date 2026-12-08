// src/util/orderTypeGuards.ts
import {
  KNOWN_ORDER_STATUSES,
  type CartItem,
  type OrderStatus,
  type RawOrderItem,
} from "../types";

export function isKnownOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === "string" &&
    (KNOWN_ORDER_STATUSES as readonly string[]).includes(value)
  );
}

export function normalizeOrderStatus(
  value: unknown,
  fallback: OrderStatus = "pending"
): OrderStatus {
  if (typeof value !== "string") return fallback;
  const normalized = value.trim().toLowerCase();
  return isKnownOrderStatus(normalized) ? normalized : fallback;
}

export function isCartItem(item: CartItem | RawOrderItem): item is CartItem {
  return (
    typeof item === "object" &&
    item !== null &&
    "product" in item &&
    typeof item.product === "object" &&
    item.product !== null &&
    typeof item.product.name === "string" &&
    typeof item.product.price === "number"
  );
}

export function getOrderItemSummary(item: CartItem | RawOrderItem): {
  name: string;
  quantity: number;
  unitPrice: number;
  notes: string | null;
} {
  const quantity = Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
    ? Number(item.quantity)
    : 1;

  if (isCartItem(item)) {
    const extrasPrice = (item.customIngredients ?? []).reduce(
      (sum, ing) => sum + (Number(ing.price) || 0),
      0
    );
    return {
      name: item.product.name,
      quantity,
      unitPrice: item.product.price + extrasPrice,
      notes: item.notes?.trim() || null,
    };
  }

  const basePrice = Number(item.price ?? item.product?.price ?? 0) || 0;
  const ingredients = item.customIngredients ?? item.custom_ingredients ?? [];
  const extrasPrice = ingredients.reduce(
    (sum, ing) => sum + (Number(ing.price) || 0),
    0
  );

  return {
    name: item.name || item.product?.name || "Prodotto",
    quantity,
    unitPrice: basePrice + extrasPrice,
    notes: item.notes?.trim() || null,
  };
}