 
//tests/pages/ClientHomePage.test.tsx
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ClientHomePage from '../../src/app/client/page';

const mocks = vi.hoisted(() => ({
  useMenuLogic: vi.fn(),
  toggleCategory: vi.fn(),
  handleProductClick: vi.fn(),
  handleConfirmAddToCart: vi.fn(),
  setIsCartOpen: vi.fn(),
  setSelectedProduct: vi.fn(),
}));

vi.mock('../../src/hooks/useMenuLogic', () => ({
  useMenuLogic: () => mocks.useMenuLogic(),
}));

vi.mock('@/src/hooks/useMenuLogic', () => ({
  useMenuLogic: () => mocks.useMenuLogic(),
}));

vi.mock('../../src/components/client/MenuHeader', () => ({
  default: ({
    title,
    totalCartItemsCount,
    onOpenCart,
  }: {
    title: string;
    totalCartItemsCount: number;
    onOpenCart: () => void;
  }) => (
    <header>
      <h1>{title}</h1>
      <button type="button" onClick={onOpenCart}>
        Carrello ({totalCartItemsCount})
      </button>
    </header>
  ),
}));

vi.mock('../../src/components/client/CategoryAccordion', () => ({
  default: ({
    category,
    onToggleCategory,
  }: {
    category: { id: number; name: string };
    onToggleCategory: (id: number) => void;
  }) => (
    <button type="button" onClick={() => onToggleCategory(category.id)}>
      {category.name}
    </button>
  ),
}));

vi.mock('../../src/components/client/ProductCustomizationModal', () => ({
  default: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Personalizza prodotto">
      <button type="button" onClick={onClose}>
        Chiudi personalizzazione
      </button>
    </div>
  ),
}));

vi.mock('../../src/components/client/CartModal', () => ({
  default: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div role="dialog" aria-label="Carrello" /> : null,
}));

const baseMenuState = {
  user: { id: 'u1', name: 'Luca' },
  categories: [{ id: 1, name: 'Pizze', slug: 'pizze' }],
  loading: false,
  openCategories: { 1: true },
  getProductPricing: vi.fn(() => ({ basePrice: 8, finalPrice: 8 })),
  selectedProduct: null,
  setSelectedProduct: mocks.setSelectedProduct,
  isCartOpen: false,
  setIsCartOpen: mocks.setIsCartOpen,
  quantity: 1,
  setQuantity: vi.fn(),
  notes: '',
  setNotes: vi.fn(),
  availableExtras: [],
  selectedExtras: [],
  handleToggleExtra: vi.fn(),
  pickupTime: '20:00',
  setPickupTime: vi.fn(),
  ingredientsMap: {},
  productsByCategory: { pizze: [] },
  isProductAvailable: vi.fn(() => true),
  toggleCategory: mocks.toggleCategory,
  handleProductClick: mocks.handleProductClick,
  handleConfirmAddToCart: mocks.handleConfirmAddToCart,
  cart: [],
  updateQuantity: vi.fn(),
  removeFromCart: vi.fn(),
  totalPrice: 0,
  sendOrder: vi.fn(),
  availablePickupSlots: ['20:00'],
  totalCartItemsCount: 2,
};

describe('ClientHomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useMenuLogic.mockReturnValue({ ...baseMenuState });
  });

  it('mostra lo stato di caricamento accessibile quando loading è true', () => {
    mocks.useMenuLogic.mockReturnValue({
      ...baseMenuState,
      loading: true,
    });

    render(<ClientHomePage />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Caricamento menu in corso/i
    );
  });

  it('renderizza header, categorie e apre il carrello al click', () => {
    render(<ClientHomePage />);

    expect(
      screen.getByRole('heading', { name: 'Benvenuto, Luca!' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pizze' }));
    expect(mocks.toggleCategory).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: /Carrello \(2\)/i }));
    expect(mocks.setIsCartOpen).toHaveBeenCalledWith(true);
  });
});