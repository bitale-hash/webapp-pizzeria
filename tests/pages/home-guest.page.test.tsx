//tests/pages/home-guest.page.test.tsx
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import UserNotLoggedInPage from '../../src/app/page';

const mocks = vi.hoisted(() => ({
  useMenuLogic: vi.fn(),
  useGuestCheckout: vi.fn(),
  handleSendOrderForGuest: vi.fn(),
}));

vi.mock('../../src/hooks/useMenuLogic', () => ({
  useMenuLogic: () => mocks.useMenuLogic(),
}));

vi.mock('../../src/hooks/useGuestCheckout', () => ({
  useGuestCheckout: (...args: unknown[]) => mocks.useGuestCheckout(...args),
}));

vi.mock('../../src/components/client/MenuHeader', () => ({
  default: ({
    title,
    subtitle,
    totalCartItemsCount,
    onOpenCart,
  }: {
    title: string;
    subtitle: string;
    totalCartItemsCount: number;
    onOpenCart: () => void;
  }) => (
    <header>
      <h1>{title}</h1>
      <p>{subtitle}</p>
      <button type="button" onClick={onOpenCart}>
        Carrello ({totalCartItemsCount})
      </button>
    </header>
  ),
}));

vi.mock('../../src/components/client/CategoryAccordion', () => ({
  default: ({
    category,
    categoryProducts,
    onProductClick,
  }: {
    category: { id: number; name: string; slug: string };
    categoryProducts: Array<{ id: number; name: string }>;
    onProductClick: (prod: { id: number; name: string }) => void;
  }) => (
    <section>
      <h2>{category.name}</h2>
      {categoryProducts.map((prod) => (
        <button
          key={prod.id}
          type="button"
          onClick={() => onProductClick(prod)}
        >
          {prod.name}
        </button>
      ))}
    </section>
  ),
}));

vi.mock('../../src/components/client/ProductCustomizationModal', () => ({
  default: ({
    selectedProduct,
    onClose,
  }: {
    selectedProduct: { name: string };
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label="Personalizza Prodotto">
      <span>Personalizza: {selectedProduct.name}</span>
      <button type="button" onClick={onClose}>
        Chiudi Personalizzazione
      </button>
    </div>
  ),
}));

vi.mock('../../src/components/client/CartModal', () => ({
  default: ({
    isOpen,
    onClose,
    sendOrder,
  }: {
    isOpen: boolean;
    onClose: () => void;
    sendOrder: () => void;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label="Carrello">
        <button type="button" onClick={sendOrder}>
          Invia Ordine Guest
        </button>
        <button type="button" onClick={onClose}>
          Chiudi Carrello
        </button>
      </div>
    ) : null,
}));

const baseMenuHook = {
  user: null,
  categories: [{ id: 1, name: 'Pizze Classiche', slug: 'pizze-classiche' }],
  loading: false,
  openCategories: { 1: true },
  getProductPricing: vi.fn(() => ({ basePrice: 8, finalPrice: 8 })),
  selectedProduct: null,
  setSelectedProduct: vi.fn(),
  isCartOpen: false,
  setIsCartOpen: vi.fn(),
  quantity: 1,
  setQuantity: vi.fn(),
  notes: '',
  setNotes: vi.fn(),
  availableExtras: [],
  selectedExtras: [],
  handleToggleExtra: vi.fn(),
  pickupTime: '20:30',
  setPickupTime: vi.fn(),
  availablePickupSlots: ['20:30', '21:00'],
  ingredientsMap: {},
  productsByCategory: {
    'pizze-classiche': [{ id: 10, name: 'Margherita' }],
  },
  isProductAvailable: vi.fn(() => true),
  toggleCategory: vi.fn(),
  handleProductClick: vi.fn(),
  handleConfirmAddToCart: vi.fn(),
  cart: [],
  updateQuantity: vi.fn(),
  removeFromCart: vi.fn(),
  totalPrice: 0,
  clearCart: vi.fn(),
  totalCartItemsCount: 0,
};

describe('Page / (UserNotLoggedInPage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useMenuLogic.mockReturnValue({ ...baseMenuHook });
    mocks.useGuestCheckout.mockReturnValue({
      handleSendOrderForGuest: mocks.handleSendOrderForGuest,
    });
  });

  it('mostra lo stato di caricamento quando loading è true', () => {
    mocks.useMenuLogic.mockReturnValue({
      ...baseMenuHook,
      loading: true,
    });

    render(<UserNotLoggedInPage />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Caricamento menu in corso... 🍕'
    );
  });

  it('renderizza header, categorie e prodotti, e apre il carrello', () => {
    const setIsCartOpen = vi.fn();
    const handleProductClick = vi.fn();

    mocks.useMenuLogic.mockReturnValue({
      ...baseMenuHook,
      totalCartItemsCount: 2,
      setIsCartOpen,
      handleProductClick,
    });

    render(<UserNotLoggedInPage />);

    expect(screen.getByText('Il Nostro Menu')).toBeInTheDocument();
    expect(screen.getByText('Pizze Classiche')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Margherita' }));
    expect(handleProductClick).toHaveBeenCalledWith({
      id: 10,
      name: 'Margherita',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Carrello (2)' }));
    expect(setIsCartOpen).toHaveBeenCalledWith(true);
  });

  it('mostra il modale di personalizzazione se selectedProduct è valorizzato e il carrello se isCartOpen è true', () => {
    mocks.useMenuLogic.mockReturnValue({
      ...baseMenuHook,
      selectedProduct: { id: 10, name: 'Margherita' },
      isCartOpen: true,
    });

    render(<UserNotLoggedInPage />);

    expect(screen.getByText('Personalizza: Margherita')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Invia Ordine Guest' })
    );
    expect(mocks.handleSendOrderForGuest).toHaveBeenCalledTimes(1);
  });
});