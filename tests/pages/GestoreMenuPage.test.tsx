//tests/pages/GestoreMenuPage.test.tsx
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import GestoreMenuPage from '../../src/app/gestore/page';

const mocks = vi.hoisted(() => ({
  useMenuLogic: vi.fn(),
  toggleCategory: vi.fn(),
  setIsCartOpen: vi.fn(),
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
    cartButtonText,
    totalCartItemsCount,
    onOpenCart,
  }: {
    title: string;
    cartButtonText?: string;
    totalCartItemsCount: number;
    onOpenCart: () => void;
  }) => (
    <header>
      <h1>{title}</h1>
      <button type="button" onClick={onOpenCart}>
        {cartButtonText ?? 'Carrello'} ({totalCartItemsCount})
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
  default: () => null,
}));

vi.mock('../../src/components/client/CartModal', () => ({
  default: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div role="dialog" aria-label="Carrello Cassa" /> : null,
}));

const baseMenuState = {
  user: { id: 'g1', name: 'Mario', role: 'gestore' },
  categories: [{ id: 1, name: 'Pizze', slug: 'pizze' }],
  loading: false,
  openCategories: { 1: true },
  getProductPricing: vi.fn(() => ({ basePrice: 8, finalPrice: 8 })),
  selectedProduct: null,
  setSelectedProduct: vi.fn(),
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
  handleProductClick: vi.fn(),
  handleConfirmAddToCart: vi.fn(),
  cart: [],
  updateQuantity: vi.fn(),
  removeFromCart: vi.fn(),
  totalPrice: 0,
  sendOrder: vi.fn(),
  availablePickupSlots: ['20:00'],
  totalCartItemsCount: 3,
};

describe('GestoreMenuPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useMenuLogic.mockReturnValue({ ...baseMenuState });
  });

  it('nega l’accesso a un ruolo non gestore/admin', () => {
    mocks.useMenuLogic.mockReturnValue({
      ...baseMenuState,
      user: { id: 'u1', name: 'Luca', role: 'cliente' },
    });

    render(<GestoreMenuPage />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Accesso Negato/i);
  });

  it('mostra lo stato di caricamento accessibile durante loading', () => {
    mocks.useMenuLogic.mockReturnValue({
      ...baseMenuState,
      loading: true,
    });

    render(<GestoreMenuPage />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Caricamento Cassa in corso/i
    );
  });

  it('renderizza il punto cassa, gestisce categorie e apre il carrello cassa', () => {
    render(<GestoreMenuPage />);

    expect(
      screen.getByRole('heading', { name: /Punto Cassa - Nuova Ordinazione/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pizze' }));
    expect(mocks.toggleCategory).toHaveBeenCalledWith(1);

    fireEvent.click(
      screen.getByRole('button', { name: /Carrello Cassa \(3\)/i })
    );
    expect(mocks.setIsCartOpen).toHaveBeenCalledWith(true);
  });
});