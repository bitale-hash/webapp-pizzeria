//tests/components/client/ReorderButton.test.tsx

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ReorderButton, {
  type ReorderItemPayload,
} from '../../../src/components/client/my-orders/ReorderButton';

const mocks = vi.hoisted(() => ({
  addToCart: vi.fn(),
  setCheckoutMeta: vi.fn(),
  isCoverEntry: vi.fn((item: unknown) =>
    Boolean((item as { isCover?: boolean })?.isCover)
  ),
}));

vi.mock('../../../src/context/CartContext', () => ({
  useCart: () => ({
    addToCart: mocks.addToCart,
    setCheckoutMeta: mocks.setCheckoutMeta,
  }),
}));

vi.mock('../../../src/context/PizzeriaContext', () => ({
  usePizzeria: () => ({
    menu: [
      { id: 10, name: 'Margherita', price: 8.5 },
      { id: 20, name: 'Diavola', price: 10 },
    ],
    ingredients: [
      { id: 101, name: 'Bufala', price: 2.5 },
      { id: 102, name: 'Salame piccante', price: 1.5 },
    ],
  }),
}));

vi.mock('../../../src/util/coverUtils', () => ({
  isCoverEntry: (item: unknown) => mocks.isCoverEntry(item),
}));

describe('ReorderButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isCoverEntry.mockImplementation(
      (item: unknown) => Boolean((item as { isCover?: boolean })?.isCover)
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('non renderizza nulla se items è vuoto', () => {
    const { container } = render(<ReorderButton items={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('aggiunge i prodotti (escludendo i coperti), riallinea prezzi/extra dal catalogo e imposta i metadati di consegna', () => {
    vi.useFakeTimers();

    const items: (ReorderItemPayload & { isCover?: boolean })[] = [
      {
        productId: 10,
        name: 'Margherita',
        quantity: 2,
        notes: '  Ben cotta  ',
        extras: [{ id: 101, name: 'Bufala', price: 1.0 }],
      },
      {
        name: 'Coperto',
        quantity: 2,
        isCover: true,
      },
    ];

    render(
      <ReorderButton
        items={items}
        orderMeta={{
          orderType: 'delivery',
          deliveryAddress: 'Via Roma 12',
          tableNumber: '5',
          covers: '3',
        }}
      />
    );

    const button = screen.getByRole('button', {
      name: /Riordina nel Carrello/i,
    });
    fireEvent.click(button);

    expect(mocks.addToCart).toHaveBeenCalledTimes(1);
    expect(mocks.addToCart).toHaveBeenCalledWith({
      productId: 10,
      name: 'Margherita',
      price: 8.5,
      quantity: 2,
      notes: 'Ben cotta',
      extras: [{ id: 101, name: 'Bufala', price: 2.5 }],
    });

    expect(mocks.setCheckoutMeta).toHaveBeenCalledWith({
      orderType: 'delivery',
      deliveryAddress: 'Via Roma 12',
      tableNumber: '',
      covers: '1',
    });

    expect(
      screen.getByRole('button', { name: /Aggiunto al Carrello/i })
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1800);
    });

    expect(
      screen.getByRole('button', { name: /Riordina nel Carrello/i })
    ).toBeInTheDocument();
  });

  it('deduce il tipo ordine "table" e preserva i coperti quando orderType non è specificato', () => {
    render(
      <ReorderButton
        items={[{ productId: 20, name: 'Diavola', quantity: 1, extras: [] }]}
        orderMeta={{
          orderType: null,
          tableNumber: '7',
          covers: 4,
        }}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Riordina nel Carrello/i })
    );

    expect(mocks.setCheckoutMeta).toHaveBeenCalledWith({
      orderType: 'table',
      deliveryAddress: '',
      tableNumber: '7',
      covers: '4',
    });
  });
});