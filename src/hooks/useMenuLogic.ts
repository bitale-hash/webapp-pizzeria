//src/hooks/useMenuLogic
// src/hooks/useMenuLogic.ts

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePizzeria, MenuItem } from '../context/PizzeriaContext';
import { useCart } from '../context/CartContext';
import {
  translateMenuTextToEn,
  type ClientLang,
} from '../context/LanguageContext';
import {
  calculateProductDiscount,
  type ActiveProductDiscount,
  type AppliedDiscountResult,
} from '../lib/discounts';

const LANG_STORAGE_KEY = 'pizzeria_client_lang';
const LANG_CHANGE_EVENT = 'pizzeria-lang-change';

function readStoredClientLang(): ClientLang {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'it';
  } catch {
    return 'it';
  }
}

export function useMenuLogic() {
  const { user } = useAuth();
  const { menu, categories, ingredients, isProductAvailable } = usePizzeria();
  const {
    cart,
    addToCart,
    updateQuantity,
    removeFromCart,
    totalPrice,
    sendOrder,
    availablePickupSlots,
    clearCart,
  } = useCart();

  const [clientLang, setClientLang] = useState<ClientLang>('it');
  const [loading, setLoading] = useState<boolean>(true);
  const [openCategories, setOpenCategories] = useState<{ [key: number]: boolean }>({});
  const [productDiscounts, setProductDiscounts] = useState<ActiveProductDiscount[]>([]);

  const [selectedProduct, setSelectedProduct] = useState<MenuItem | null>(null);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [quantity, setQuantity] = useState<number>(1);
  const [notes, setNotes] = useState<string>('');
  const [selectedExtras, setSelectedExtras] = useState<{ id: number; name: string; price: number }[]>([]);

  const [pickupTime, setPickupTime] = useState<string>('ASAP');

  // Sincronizza la lingua corrente per gli extra dinamici
  useEffect(() => {
    setClientLang(readStoredClientLang());

    const handleLangChange = (event: Event) => {
      const customEvent = event as CustomEvent<ClientLang>;
      if (customEvent?.detail === 'it' || customEvent?.detail === 'en') {
        setClientLang(customEvent.detail);
      } else {
        setClientLang(readStoredClientLang());
      }
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (!event.key || event.key === LANG_STORAGE_KEY) {
        setClientLang(readStoredClientLang());
      }
    };

    window.addEventListener(LANG_CHANGE_EVENT, handleLangChange);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener(LANG_CHANGE_EVENT, handleLangChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Carica gli sconti prodotto attivi dal DB
  useEffect(() => {
    let active = true;
    async function loadDiscounts() {
      try {
        const res = await fetch('/api/product-discounts');
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.discounts || data.data || [];
        if (active) {
          setProductDiscounts(list);
        }
      } catch (err) {
        console.error('Errore caricamento sconti prodotto:', err);
      }
    }
    loadDiscounts();
    return () => {
      active = false;
    };
  }, []);

  // Mappa slug -> categoryId per risolvere correttamente il target CATEGORY anche se manca product.categoryId
  const categorySlugToId = useMemo(() => {
    const map = new Map<string, number>();
    categories.forEach((cat) => {
      map.set(cat.slug, cat.id);
    });
    return map;
  }, [categories]);

  const getProductPricing = useCallback(
    (product: MenuItem): AppliedDiscountResult => {
      const resolvedCategoryId =
        (product as any).categoryId ?? (product.category ? categorySlugToId.get(product.category) : null);

      return calculateProductDiscount(
        {
          id: product.id,
          price: product.price,
          categoryId: resolvedCategoryId,
        },
        productDiscounts
      );
    },
    [productDiscounts, categorySlugToId]
  );

  // Mappa degli extra dinamica basata sugli ingredienti e sulla lingua attiva
  const availableExtras = useMemo(() => {
    return ingredients.map((ing: any) => {
      const rawName = String(ing.name ?? '');
      const translatedName =
        clientLang === 'en' ? translateMenuTextToEn(rawName) : rawName;
      return {
        id: ing.id,
        name: translatedName + (ing.isSpecial ? ' ⚠️' : ''),
        price: Number(ing.price),
      };
    });
  }, [ingredients, clientLang]);

  // Map per la ricerca rapida degli ingredienti
  const ingredientsMap = useMemo(() => {
    const map = new Map<number, (typeof ingredients)[0]>();
    ingredients.forEach((ing) => map.set(ing.id, ing));
    return map;
  }, [ingredients]);

  // Prodotti divisi per categoria con controllo stock 
  const productsByCategory = useMemo(() => {
    const map: { [key: string]: MenuItem[] } = {};
    categories.forEach((cat) => {
      map[cat.slug] = menu.filter((prod) => {
        if (prod.category !== cat.slug) return false;
        if (typeof isProductAvailable === 'function' && !isProductAvailable(prod)) {
          return false;
        }
        if (!prod.ingredientIds || prod.ingredientIds.length === 0) return true;

        const allIngredientsInStock = prod.ingredientIds.every((ingId) => {
          const ing = ingredientsMap.get(ingId);
          if (!ing) return true;
          const inStockValue = (ing as any).in_stock ?? (ing as any).inStock ?? true;
          return Boolean(inStockValue);
        });

        return allIngredientsInStock;
      });
    });
    return map;
  }, [categories, menu, ingredientsMap, isProductAvailable]);

  useEffect(() => {
    if (availablePickupSlots && availablePickupSlots.length > 0) {
      if (pickupTime === 'ASAP' || !availablePickupSlots.includes(pickupTime)) {
        setPickupTime(availablePickupSlots[0]);
      }
    }
  }, [availablePickupSlots, pickupTime]);

  useEffect(() => {
    if (categories.length > 0) {
      const initialOpenState: { [key: number]: boolean } = {};
      categories.forEach((cat) => {
        initialOpenState[cat.id] = true;
      });
      setOpenCategories(initialOpenState);
      setLoading(false);
    } else {
      const timer = setTimeout(() => setLoading(false), 500);
      return () => clearTimeout(timer);
    }
  }, [categories]);

  const toggleCategory = (catId: number) => {
    setOpenCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const handleProductClick = (product: MenuItem, isNonCustomizable?: boolean) => {
    setQuantity(1);
    setNotes('');
    setSelectedExtras([]);

    const category = categories.find(
      (cat) => cat.slug === product.category || cat.id === (product as any).categoryId
    );

    const isDrink =
      product.category === 'bevande' ||
      product.category === 'bibite' ||
      product.category === 'bevanda';

    if (isNonCustomizable || isDrink || !category || !category.hasIngredients) {
      const pricing = getProductPricing(product);
      addToCart({
        productId: product.id,
        name: product.name,
        price: pricing.finalPrice,
        quantity: 1,
        notes: '',
        extras: [],
        categoryId: (product as any).categoryId ?? category?.id,
      });
    } else {
      setSelectedProduct(product);
    }
  };

  const handleToggleExtra = (extra: { id: number; name: string; price: number }) => {
    setSelectedExtras((prev) => {
      const exists = prev.some((e) => e.id === extra.id);
      return exists ? prev.filter((e) => e.id !== extra.id) : [...prev, extra];
    });
  };

  const handleConfirmAddToCart = () => {
    if (!selectedProduct) return;

    const pricing = getProductPricing(selectedProduct);

    addToCart({
      productId: selectedProduct.id,
      name: selectedProduct.name,
      price: pricing.finalPrice,
      quantity: quantity,
      notes,
      extras: selectedExtras,
      categoryId: selectedProduct.categoryId,
    });

    setSelectedProduct(null);
  };

  const totalCartItemsCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  return {
    user,
    menu,
    categories,
    ingredients,
    loading,
    openCategories,
    productDiscounts,
    getProductPricing,
    selectedProduct,
    setSelectedProduct,
    isCartOpen,
    setIsCartOpen,
    quantity,
    setQuantity,
    notes,
    setNotes,
    availableExtras,
    selectedExtras,
    handleToggleExtra,
    pickupTime,
    setPickupTime,
    availablePickupSlots,
    ingredientsMap,
    productsByCategory,
    isProductAvailable,
    toggleCategory,
    handleProductClick,
    handleConfirmAddToCart,
    cart,
    addToCart,
    updateQuantity,
    removeFromCart,
    totalPrice,
    sendOrder,
    clearCart,
    totalCartItemsCount,
  };
}