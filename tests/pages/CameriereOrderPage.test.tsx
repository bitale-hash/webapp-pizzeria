//tests/pages/CameriereOrderPage.test.tsx
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import CameriereOrderPage from '../../src/app/cameriere/ordina/page';

const mocks = vi.hoisted(() => ({
  useMenuLogic: vi.fn(),
  useWaiterCheckout: vi.fn(),
  useAuth: vi.fn(),
  setIsCartOpen: vi.fn(),
  setSelectedProduct: vi.fn(),
  setQuantity: vi.fn(),
  setNotes: vi.fn(),
  handleToggleExtra: vi.fn(),
  toggleCategory: vi.fn(),
  handleProductClick: vi.fn(),
  handleConfirmAddToCart: vi.fn(),
  updateQuantity: vi.fn(),
  removeFromCart: vi.fn(),
  sendOrder: vi.fn(),
  handleWaiterSendOrder: vi.fn(),
}));

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mocks.useAuth(),
}));

vi.mock('../../src/hooks/useMenuLogic', () => ({
  useMenuLogic: () => mocks.useMenuLogic(),
}));

vi.mock('../../src/hooks/useWaiterCheckout', () => ({
  useWaiterCheckout: (...args: unknown[]) => mocks.useWaiterCheckout(...args),
}));

vi.mock('../../src/components/client/MenuHeader', () => ({
  default: ({
    title,
    onOpenCart,
    cartButtonText,
  }: {
    title: string;
    onOpenCart: () => void;
    cartButtonText: string;
  }) => (
    <header>
      <h1>{title}</h1>
      <button type="button" onClick={onOpenCart}>
        {cartButtonText}
      </button>
    </header>
  ),
}));

vi.mock('../../src/components/client/CategoryAccordion', () => ({
  default: ({
    category,
    onToggleCategory,
    onProductClick,
  }: {
    category: { id: string; name: string; slug: string };
    onToggleCategory: (id: string) => void;
    onProductClick: (product: { id: string; name: string }) => void;
  }) => (
    <div>
      <button type="button" onClick={() => onToggleCategory(category.id)}>
        {category.name}
      </button>
      <button
        type="button"
        onClick={() => onProductClick({ id: 'p-1', name: 'Margherita' })}
      >
        Seleziona Margherita
      </button>
    </div>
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
    <div role="dialog">
      <span>Personalizza {selectedProduct.name}</span>
      <button type="button" onClick={onClose}>
        Chiudi personalizzazione
      </button>
    </div>
  ),
}));

vi.mock('../../src/components/cameriere/WaiterCartModal', () => ({
  default: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="waiter-cart-modal">Modale Carrello</div> : null,
}));

const baseMenuState = {
  categories: [{ id: 'cat-1', name: 'Pizze', slug: 'pizze' }],
  loading: false,
  openCategories: { 'cat-1': true },
  getProductPricing: vi.fn(() => ({ basePrice: 8, finalPrice: 8 })),
  selectedProduct: null,
  setSelectedProduct: mocks.setSelectedProduct,
  isCartOpen: false,
  setIsCartOpen: mocks.setIsCartOpen,
  quantity: 1,
  setQuantity: mocks.setQuantity,
  notes: '',
  setNotes: mocks.setNotes,
  availableExtras: [],
  selectedExtras: [],
  handleToggleExtra: mocks.handleToggleExtra,
  ingredientsMap: {},
  productsByCategory: { pizze: [{ id: 'p-1', name: 'Margherita' }] },
  isProductAvailable: vi.fn(() => true),
  toggleCategory: mocks.toggleCategory,
  handleProductClick: mocks.handleProductClick,
  handleConfirmAddToCart: mocks.handleConfirmAddToCart,
  cart: [],
  updateQuantity: mocks.updateQuantity,
  removeFromCart: mocks.removeFromCart,
  totalPrice: 16,
  sendOrder: mocks.sendOrder,
  availablePickupSlots: ['20:00'],
  totalCartItemsCount: 2,
};

describe('CameriereOrderPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useAuth.mockReturnValue({
      user: { id: 'waiter-1', name: 'Marco', role: 'cameriere' },
    });
    mocks.useMenuLogic.mockReturnValue({ ...baseMenuState });
    mocks.useWaiterCheckout.mockReturnValue({
      tableNumber: '3',
      isSubmitting: false,
      displayTotal: 16,
      handleWaiterSendOrder: mocks.handleWaiterSendOrder,
    });
  });

  it('mostra lo stato di caricamento quando loading è true', () => {
    mocks.useMenuLogic.mockReturnValue({
      ...baseMenuState,
      loading: true,
    });

    render(<CameriereOrderPage />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Caricamento Menu Sala in corso/i
    );
  });

  it('renderizza header, categorie e apre carrello o modale di personalizzazione', () => {
    mocks.useMenuLogic.mockReturnValue({
      ...baseMenuState,
      selectedProduct: { id: 'p-1', name: 'Margherita' },
      isCartOpen: true,
    });

    render(<CameriereOrderPage />);

    expect(
      screen.getByRole('heading', { name: /Ordinazione Sala/i })
    ).toBeInTheDocument();
    expect(screen.getByTestId('waiter-cart-modal')).toBeInTheDocument();
    expect(screen.getByText('Personalizza Margherita')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Carrello Tavolo' }));
    expect(mocks.setIsCartOpen).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: 'Pizze' }));
    expect(mocks.toggleCategory).toHaveBeenCalledWith('cat-1');

    fireEvent.click(
      screen.getByRole('button', { name: 'Seleziona Margherita' })
    );
    expect(mocks.handleProductClick).toHaveBeenCalledWith({
      id: 'p-1',
      name: 'Margherita',
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Chiudi personalizzazione' })
    );
    expect(mocks.setSelectedProduct).toHaveBeenCalledWith(null);
  });

  it('mostra il messaggio di invio ordine quando isSubmitting è true', () => {
    mocks.useWaiterCheckout.mockReturnValue({
      tableNumber: '3',
      isSubmitting: true,
      displayTotal: 16,
      handleWaiterSendOrder: mocks.handleWaiterSendOrder,
    });

    render(<CameriereOrderPage />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Invio ordine in corso/i
    );
  });
});