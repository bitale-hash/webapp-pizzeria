//types/index
// src/types/index.ts
import { UserCoupon } from "./promo";

export type UserRole =
  | "cliente"
  | "gestore"
  | "pizzaiolo"
  | "admin"
  | "corriere"
  | "cameriere";

// Ingrediente (gestito dal Gestore o Admin)
export interface Ingredient {
  id: number;
  name: string;
  price: number;
  is_available: boolean; // Toggle disponibilità
}

// Prodotto (Pizze, Bibite, Dessert)
export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  image_url?: string;
  is_available: boolean; // Toggle disponibilità menù cliente
}

// Elemento nel carrello del cliente (con eventuali personalizzazioni)
export interface CartItem {
  product: Product;
  quantity: number;
  customIngredients?: Ingredient[]; // Modifiche agli ingredienti
  notes?: string; // Es. "senza cipolla"
}

// Formato standardizzato per gli item di un ordine salvato su DB/API
export interface RawOrderItem {
  id?: string | number;
  productId?: string | number;
  product_id?: string | number;
  product?: Partial<Product>;
  name?: string;
  price?: number;
  quantity: number;
  customIngredients?: Ingredient[];
  custom_ingredients?: Ingredient[];
  notes?: string | null;
}

export const KNOWN_ORDER_STATUSES = [
  "pending",
  "preparing",
  "baking",
  "ready",
  "delivering",
  "completed",
] as const;

// Stati dell'ordine standardizzati in tutto il sistema
export type OrderStatus = (typeof KNOWN_ORDER_STATUSES)[number];

// Modello dell'Ordine
export interface Order {
  id: string | number;
  customerName?: string;
  customer_name?: string;
  items: Array<CartItem | RawOrderItem>;
  status: OrderStatus | (string & {});
  totalPrice?: number;
  total_price?: number;
  created_at?: string;
  pickupTime?: string;
  orderType?: string;
  tableNumber?: number | null;
  deliveryAddress?: string | null;
  covers?: number | null;
}

export interface ClientProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole | string;
  phone: string | null;
  points: number;
  lastOrderAt: string | null;
  createdAt: string;
  coupons: UserCoupon[];
}