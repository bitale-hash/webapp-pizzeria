// src/context/PizzeriaContext.tsx
'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';

export interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  image?: string;
  category: string;
  categoryId?: number;
  ingredientIds?: number[];
}

export interface Ingredient {
  id: number;
  name: string;
  price: number;
  pricePerKg: number;
  inStock: boolean;
  isSpecial: boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  hasIngredients: boolean;
  departmentId?: number | null;
}

export interface Department {
  id: number;
  name: string;
  slug?: string;
}

type ApiProductPayload = {
  id: number;
  name: string;
  description?: string | null;
  price: number | string;
  image_url?: string | null;
  categoryId?: number | null;
  category?: { slug?: string } | null;
  ingredients?: Array<{ ingredientId: number }> | null;
};

type ApiIngredientPayload = {
  id: number;
  name: string;
  price: number | string;
  pricePerKg?: number | string;
  inStock: boolean;
  isSpecial?: boolean;
};

interface PizzeriaContextType {
  menu: MenuItem[];
  ingredients: Ingredient[];
  categories: Category[];
  departments: Department[];
  isLoading: boolean;
  error: string | null;
  fetchMenu: () => Promise<void>;
  fetchIngredients: () => Promise<void>;
  fetchCategories: () => Promise<void>;
  fetchDepartments: () => Promise<void>;
  addProduct: (product: {
    category: string;
    name: string;
    description: string;
    price: number;
    imageFile?: File | null;
    ingredientIds: number[];
  }) => Promise<void>;
  deleteProduct: (id: number) => Promise<void>;
  toggleIngredientStock: (id: number) => Promise<void>;
  addIngredient: (
    name: string,
    price: number,
    pricePerKg: number,
    isSpecial: boolean
  ) => Promise<void>;
  deleteIngredient: (id: number) => Promise<void>;
  addCategory: (
    name: string,
    hasIngredients: boolean,
    departmentId?: number | null
  ) => Promise<void>;
  updateCategory: (
    id: number,
    name: string,
    hasIngredients: boolean,
    departmentId?: number | null
  ) => Promise<void>;
  deleteCategory: (id: number) => Promise<void>;
  isProductAvailable: (product: MenuItem) => boolean;
  reorderCategories: (newCategories: Category[]) => Promise<void>;
  reorderProducts: (
    categorySlug: string,
    index: number,
    direction: 'up' | 'down'
  ) => Promise<void>;
}

const PizzeriaContext = createContext<PizzeriaContextType | undefined>(undefined);

function mapApiProduct(prod: ApiProductPayload): MenuItem {
  return {
    id: prod.id,
    name: prod.name,
    description: prod.description ?? '',
    price: Number(prod.price ?? 0),
    image: prod.image_url ?? undefined,
    category: prod.category?.slug ?? '',
    categoryId: prod.categoryId ?? undefined,
    ingredientIds: Array.isArray(prod.ingredients)
      ? prod.ingredients.map((i) => i.ingredientId)
      : [],
  };
}

async function parseApiResponse<T extends { success?: boolean; error?: string }>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const text = await res.text();
  let parsed: Record<string, unknown> = {};

  if (text) {
    try {
      const json: unknown = JSON.parse(text);
      if (typeof json === 'object' && json !== null && !Array.isArray(json)) {
        parsed = json as Record<string, unknown>;
      }
    } catch {
      throw new Error(fallbackError);
    }
  }

  const message =
    typeof parsed.error === 'string' && parsed.error.trim().length > 0
      ? parsed.error
      : fallbackError;

  if (!res.ok || parsed.success === false) {
    throw new Error(message);
  }

  return parsed as T;
}

export const PizzeriaProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMenu = useCallback(async () => {
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      const data = await parseApiResponse<{
        success?: boolean;
        data?: ApiProductPayload[];
      }>(res, 'Errore nel caricamento del menù');

      if (Array.isArray(data.data)) {
        setMenu(data.data.map(mapApiProduct));
      }
      setError(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Errore nel caricamento del menù';
      setError(msg);
      console.error('Errore fetchMenu:', err);
    }
  }, []);

  const fetchIngredients = useCallback(async () => {
    try {
      const res = await fetch('/api/ingredients', { cache: 'no-store' });
      const data = await parseApiResponse<{
        success?: boolean;
        data?: ApiIngredientPayload[];
      }>(res, 'Errore nel caricamento degli ingredienti');

      if (Array.isArray(data.data)) {
        setIngredients(
          data.data.map((ing) => ({
            id: ing.id,
            name: ing.name,
            price: Number(ing.price ?? 0),
            pricePerKg: Number(ing.pricePerKg ?? 0),
            inStock: Boolean(ing.inStock),
            isSpecial: Boolean(ing.isSpecial),
          }))
        );
      }
      setError(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Errore nel caricamento degli ingredienti';
      setError(msg);
      console.error('Errore fetchIngredients:', err);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/categories', { cache: 'no-store' });
      const data = await parseApiResponse<{
        success?: boolean;
        data?: Category[];
      }>(res, 'Errore nel caricamento delle categorie');

      if (Array.isArray(data.data)) {
        setCategories(data.data);
      }
      setError(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Errore nel caricamento delle categorie';
      setError(msg);
      console.error('Errore fetchCategories:', err);
    }
  }, []);

  const fetchDepartments = useCallback(async () => {
    try {
      const res = await fetch('/api/departments', { cache: 'no-store' });
      const data = await parseApiResponse<{
        success?: boolean;
        departments?: Department[];
        data?: Department[];
      }>(res, 'Errore nel caricamento dei reparti');

      const list = data.departments ?? data.data;
      if (Array.isArray(list)) {
        setDepartments(list);
      }
      setError(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Errore nel caricamento dei reparti';
      setError(msg);
      console.error('Errore fetchDepartments:', err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    Promise.all([
      fetchMenu(),
      fetchIngredients(),
      fetchCategories(),
      fetchDepartments(),
    ]).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchMenu, fetchIngredients, fetchCategories, fetchDepartments]);

  const addProduct = async (product: {
    category: string;
    name: string;
    description: string;
    price: number;
    imageFile?: File | null;
    ingredientIds: number[];
  }) => {
    const formData = new FormData();
    formData.append('name', product.name);
    formData.append('description', product.description);
    formData.append('price', String(product.price));
    formData.append('categorySlug', product.category);
    if (product.imageFile) formData.append('image', product.imageFile);
    product.ingredientIds?.forEach((id) =>
      formData.append('ingredientIds', String(id))
    );

    const res = await fetch('/api/products', {
      method: 'POST',
      body: formData,
    });
    const result = await parseApiResponse<{
      success?: boolean;
      data?: ApiProductPayload;
    }>(res, 'Errore nella creazione del prodotto');

    if (result.data) {
      const created = mapApiProduct(result.data);
      setMenu((prev) => [...prev, created]);
    }
    setError(null);
  };

  const addIngredient = async (
    name: string,
    price: number,
    pricePerKg: number,
    isSpecial: boolean
  ) => {
    const res = await fetch('/api/ingredients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, price, pricePerKg, isSpecial }),
    });
    const data = await parseApiResponse<{
      success?: boolean;
      data?: ApiIngredientPayload;
    }>(res, "Errore nell'aggiunta dell'ingrediente");

    if (data.data) {
      setIngredients((prev) => [
        ...prev,
        {
          id: data.data!.id,
          name: data.data!.name,
          price: Number(data.data!.price ?? 0),
          pricePerKg: Number(data.data!.pricePerKg ?? 0),
          inStock: Boolean(data.data!.inStock),
          isSpecial: Boolean(data.data!.isSpecial),
        },
      ]);
    }
    setError(null);
  };

  const addCategory = async (
    name: string,
    hasIngredients: boolean,
    departmentId?: number | null
  ) => {
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, hasIngredients, departmentId }),
    });
    const data = await parseApiResponse<{
      success?: boolean;
      data?: Category;
    }>(res, "Errore nell'aggiunta della categoria");

    if (data.data) {
      setCategories((prev) => [...prev, data.data!]);
    }
    setError(null);
  };

  const deleteCategory = async (id: number) => {
    const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
    await parseApiResponse(res, "Errore nell'eliminazione della categoria");
    setCategories((prev) => prev.filter((cat) => cat.id !== id));
    await fetchMenu();
    setError(null);
  };

  const deleteIngredient = async (id: number) => {
    const res = await fetch(`/api/ingredients/${id}`, { method: 'DELETE' });
    await parseApiResponse(res, "Errore nell'eliminazione dell'ingrediente");
    setIngredients((prev) => prev.filter((ing) => ing.id !== id));
    setError(null);
  };

  const deleteProduct = async (id: number) => {
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' }); // era /api/product/${id}
    await parseApiResponse(res, "Errore nell'eliminazione del prodotto");
    setMenu((prev) => prev.filter((item) => item.id !== id));
    setError(null);
  };

  const toggleIngredientStock = async (id: number) => {
    const ingredient = ingredients.find((i) => i.id === id);
    if (!ingredient) return;

    const newStockStatus = !ingredient.inStock;

    try {
      const res = await fetch(`/api/ingredients/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inStock: newStockStatus }),
      });
      await parseApiResponse(res, "Errore nell'aggiornamento della disponibilità");
      setIngredients((prev) =>
        prev.map((ing) =>
          ing.id === id ? { ...ing, inStock: newStockStatus } : ing
        )
      );
      setError(null);
    } catch (err: unknown) {
      console.error("Errore durante l'aggiornamento dello stock sul server:", err);
      throw err;
    }
  };

  const updateCategory = async (
    id: number,
    name: string,
    hasIngredients: boolean,
    departmentId?: number | null
  ) => {
    const res = await fetch(`/api/categories/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        hasIngredients,
        departmentId: departmentId ?? null,
      }),
    });
    const data = await parseApiResponse<{
      success?: boolean;
      data?: Category;
    }>(res, "Errore nell'aggiornamento della categoria");

    if (data.data) {
      setCategories((prev) =>
        prev.map((cat) => (cat.id === id ? data.data! : cat))
      );
    }
    setError(null);
  };

  const reorderCategories = async (newCategories: Category[]) => {
    const previousCategories = categories;
    setCategories(newCategories);
    try {
      const itemsPayload = newCategories.map((cat, idx) => ({
        id: cat.id,
        position: idx,
      }));
      const res = await fetch('/api/categories/reorder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsPayload }),
      });
      await parseApiResponse(
        res,
        "Errore nel salvataggio dell'ordinamento categorie"
      );
      setError(null);
    } catch (err: unknown) {
      console.error('Errore salvataggio categorie:', err);
      setCategories(previousCategories);
    }
  };

  const reorderProducts = async (
    categorySlug: string,
    index: number,
    direction: 'up' | 'down'
  ) => {
    const catProducts = menu.filter((p) => p.category === categorySlug);
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= catProducts.length) return;

    const updatedCatProducts = [...catProducts];
    const temp = updatedCatProducts[index];
    updatedCatProducts[index] = updatedCatProducts[targetIndex];
    updatedCatProducts[targetIndex] = temp;

    let catIndex = 0;
    const newMenu = menu.map((prod) => {
      if (prod.category === categorySlug) {
        const p = updatedCatProducts[catIndex];
        catIndex++;
        return p;
      }
      return prod;
    });

    setMenu(newMenu);

    try {
      const itemsPayload = updatedCatProducts.map((p, idx) => ({
        id: p.id,
        position: idx,
      }));
      const response = await fetch('/api/products/reorder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsPayload }),
      });

      await parseApiResponse(
        response,
        "Errore nel salvataggio dell'ordinamento prodotti"
      );
      setError(null);
    } catch (err: unknown) {
      console.error('Errore salvataggio prodotti:', err);
      await fetchMenu();
    }
  };

  const isProductAvailable = (product: MenuItem): boolean => {
    if (!product.ingredientIds || product.ingredientIds.length === 0) return true;
    return product.ingredientIds.every((ingId) => {
      const ingredient = ingredients.find((i) => i.id === ingId);
      return ingredient ? ingredient.inStock : true;
    });
  };

  return (
    <PizzeriaContext.Provider
      value={{
        menu,
        ingredients,
        categories: categories,
        departments,
        isLoading,
        error,
        fetchMenu,
        fetchIngredients,
        fetchCategories,
        fetchDepartments,
        addProduct,
        deleteProduct,
        reorderProducts,
        toggleIngredientStock,
        addIngredient,
        deleteIngredient,
        addCategory,
        updateCategory,
        deleteCategory,
        reorderCategories,
        isProductAvailable,
      }}
    >
      {children}
    </PizzeriaContext.Provider>
  );
};

export const usePizzeria = () => {
  const context = useContext(PizzeriaContext);
  if (!context) {
    throw new Error(
      "usePizzeria deve essere usato all'interno di un PizzeriaProvider"
    );
  }
  return context;
};