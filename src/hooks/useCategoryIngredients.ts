//src/hooks/useCategoryIngredients.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Category,
  Ingredient,
} from "../components/admin/gestione-avanzata/sub-components/CategoryIngredientsList";

interface CategoryIngredient {
  categoryId: number;
  ingredientId: number;
  quantity: number;
}

type RawCategory = Partial<Category> & {
  id: number;
  name: string;
};

export function useCategoryIngredients() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number | string>>(
    {}
  );
  const [activeTab, setActiveTab] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const isMountedRef = useRef(true);
  const messageTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearMessageTimer = useCallback(() => {
    if (messageTimeoutRef.current !== null) {
      clearTimeout(messageTimeoutRef.current);
      messageTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearMessageTimer();
    };
  }, [clearMessageTimer]);

  const fetchData = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
    }
    try {
      const res = await fetch("/api/category-ingredients", {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!isMountedRef.current) return;

      if (res.ok && data?.success) {
        const nextCategories: Category[] = Array.isArray(data.categories)
          ? data.categories.map((category: RawCategory) => ({
              id: category.id,
              name: category.name,
              slug: typeof category.slug === "string" ? category.slug : "",
              hasIngredients: Boolean(category.hasIngredients),
            }))
          : [];
        const nextIngredients: Ingredient[] = Array.isArray(data.ingredients)
          ? data.ingredients
          : [];

        setCategories(nextCategories);
        setIngredients(nextIngredients);
        setActiveTab((prev) => {
          if (
            prev !== null &&
            nextCategories.some((category) => category.id === prev)
          ) {
            return prev;
          }
          return nextCategories.length > 0 ? nextCategories[0].id : null;
        });

        const qtyMap: Record<string, number> = {};
        if (Array.isArray(data.categoryIngredients)) {
          data.categoryIngredients.forEach((ci: CategoryIngredient) => {
            qtyMap[`${ci.categoryId}-${ci.ingredientId}`] = ci.quantity;
          });
        }
        setQuantities(qtyMap);
      }
    } catch {
      // Gestione silenziosa al caricamento iniziale
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleQuantityChange = useCallback(
    (categoryId: number, ingredientId: number, value: string) => {
      setQuantities((prev) => ({
        ...prev,
        [`${categoryId}-${ingredientId}`]: value,
      }));
    },
    []
  );

  const handleSaveAll = useCallback(async () => {
    if (saving) return;
    clearMessageTimer();
    setSaving(true);
    setMessage("");

    try {
      const items = Object.entries(quantities).map(([key, qty]) => {
        const [categoryId, ingredientId] = key.split("-");
        const numericQty = qty === "" ? 0 : Number(qty);
        return {
          categoryId: Number(categoryId),
          ingredientId: Number(ingredientId),
          quantity: Number.isFinite(numericQty) ? numericQty : 0,
        };
      });

      const res = await fetch("/api/category-ingredients", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });

      const data = await res.json().catch(() => null);
      if (!isMountedRef.current) return;

      if (res.ok && data?.success) {
        setMessage("Modifiche salvate con successo!");
        messageTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            setMessage("");
          }
        }, 3000);
      } else {
        setMessage("Errore durante il salvataggio.");
      }
    } catch {
      if (isMountedRef.current) {
        setMessage("Errore di connessione.");
      }
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  }, [saving, quantities, clearMessageTimer]);

  return {
    categories,
    ingredients,
    quantities,
    activeTab,
    setActiveTab,
    loading,
    saving,
    message,
    fetchData,
    handleQuantityChange,
    handleSaveAll,
  };
}