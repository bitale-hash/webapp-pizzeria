// src/hooks/usePanoramica 

import { useState, useEffect, useCallback } from 'react';

export interface Ingredient {
  id: number;
  name: string;
  price: number;
  isSpecial: boolean;
  inStock: boolean;
}

export function usePanoramica() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchIngredients = useCallback(async () => {
    try {
      const res = await fetch('/api/ingredients');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      const rawList = Array.isArray(data)
        ? data
        : (data.ingredients || data.data || []);

      if (Array.isArray(rawList)) {
        const formatted: Ingredient[] = rawList.map((ing: Record<string, unknown>) => {
          const rawPrice = Number(ing.price);
          const price = Number.isFinite(rawPrice) ? rawPrice : 0;

          return {
            id: Number(ing.id),
            name: String(ing.name || ''),
            price,
            isSpecial: Boolean(ing.isSpecial ?? ing.is_special ?? false),
            inStock: Boolean(ing.inStock ?? ing.in_stock ?? true),
          };
        });
        setIngredients(formatted);
      }
    } catch (err) {
      console.error('Errore caricamento ingredienti:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIngredients();
  }, [fetchIngredients]);

  const handleToggleStock = async (id: number, currentStatus: boolean) => {
    const newStatus = !currentStatus;
    setUpdatingId(id);

    try {
      const res = await fetch(`/api/ingredients/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inStock: newStatus, in_stock: newStatus }),
      });

      if (res.ok) {
        setIngredients((prev) =>
          prev.map((ing) => (ing.id === id ? { ...ing, inStock: newStatus } : ing))
        );
      } else {
        alert("Errore durante l'aggiornamento dello stock.");
      }
    } catch (error) {
      console.error(error);
      alert('Errore di connessione.');
    } finally {
      setUpdatingId(null);
    }
  };

  return {
    ingredients,
    loading,
    updatingId,
    handleToggleStock,
  };
}