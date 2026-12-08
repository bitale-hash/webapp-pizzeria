//tests/context/CartContext.test

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { OrderProvider, useOrders } from '../../src/context/OrderContext';
import { PizzeriaProvider } from '../../src/context/PizzeriaContext';
import { CartProvider, useCart } from '../../src/context/CartContext';

function CartConsumer() {
  const {
    cart,
    totalPrice,
    cartError,
    availablePickupSlots,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    calculateFinalTotal,
    sendOrder,
  } = useCart();
  const { orders } = useOrders();

  return (
    <div>
      <div data-testid="cart-count">{cart.length}</div>
      <div data-testid="total-price">{totalPrice}</div>
      <div data-testid="cart-error">{cartError ?? ''}</div>
      <div data-testid="slots-count">{availablePickupSlots.length}</div>
      <div data-testid="kds-orders-count">{orders.length}</div>
      <div data-testid="final-total" />
      <div data-testid="send-result" />

      <button
        type="button"
        onClick={() =>
          addToCart({
            productId: 1,
            name: 'Margherita',
            price: 7,
            quantity: 1,
            notes: '',
            extras: [{ id: 2, name: 'Bufala', price: 2 }],
            categoryId: 1,
            departmentId: 1,
          })
        }
      >
        Aggiungi Margherita
      </button>

      {cart[0] && (
        <>
          <button
            type="button"
            onClick={() => updateQuantity(cart[0].id, 1)}
          >
            +1
          </button>
          <button
            type="button"
            onClick={() => removeFromCart(cart[0].id)}
          >
            Rimuovi
          </button>
        </>
      )}

      <button type="button" onClick={clearCart}>
        Svuota
      </button>

      <button
        type="button"
        onClick={async () => {
          const total = await calculateFinalTotal('delivery', 1);
          const el = document.querySelector('[data-testid="final-total"]');
          if (el) el.textContent = String(total);
        }}
      >
        Calcola Totale Delivery
      </button>

      <button
        type="button"
        onClick={async () => {
          const res = await sendOrder('Mario Rossi', 'ASAP', {
            orderType: 'counter',
            tableNumber: null,
            deliveryAddress: null,
          });
          const el = document.querySelector('[data-testid="send-result"]');
          if (el) el.textContent = String(res ?? '');
        }}
      >
        Invia Ordine Banco
      </button>
    </div>
  );
}

const fullDaySchedule = JSON.stringify({
  isClosed: false,
  hasLunch: true,
  lunchOpen: '00:00',
  lunchClose: '23:45',
  hasDinner: false,
  dinnerOpen: '',
  dinnerClose: '',
});

describe('CartContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lancia errore se useCart è usato fuori da CartProvider', () => {
    function Outside() {
      useCart();
      return null;
    }

    expect(() => render(<Outside />)).toThrow(
      "useCart deve essere usato all'interno di un CartProvider"
    );
  });

  it('aggiunge articoli, accorpa identici, calcola totali con tariffe e invia ordine al KDS', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.includes('/api/departments')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [{ id: 1, maxCapacity: 10, fixedTimeMinutes: null }],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/settings')) {
        return new Response(
          JSON.stringify({
            success: true,
            settings: {
              order_types_config: JSON.stringify({
                deliveryFee: 3.5,
                tableServiceFee: 2,
              }),
              schedule_sunday: fullDaySchedule,
              schedule_monday: fullDaySchedule,
              schedule_tuesday: fullDaySchedule,
              schedule_wednesday: fullDaySchedule,
              schedule_thursday: fullDaySchedule,
              schedule_friday: fullDaySchedule,
              schedule_saturday: fullDaySchedule,
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/calendar')) {
        return new Response(
          JSON.stringify({ success: true, exceptions: [] }),
          { status: 200 }
        );
      }
      if (url.includes('/api/products')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                id: 1,
                name: 'Margherita',
                description: 'Classica',
                price: 7,
                category: { slug: 'pizze' },
                ingredients: [{ ingredientId: 10 }],
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/ingredients')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                id: 10,
                name: 'Mozzarella',
                price: 1,
                pricePerKg: 8,
                inStock: true,
                isSpecial: false,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/categories')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                id: 1,
                name: 'Pizze',
                slug: 'pizze',
                hasIngredients: true,
                departmentId: 1,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (method === 'GET' && url.includes('/api/orders')) {
        return new Response(
          JSON.stringify({ success: true, orders: [] }),
          { status: 200 }
        );
      }
      if (method === 'POST' && url.includes('/api/orders')) {
        return new Response(JSON.stringify({ success: true }), {
          status: 201,
        });
      }

      return new Response(JSON.stringify({ success: false }), { status: 404 });
    });

    render(
      <OrderProvider>
        <PizzeriaProvider>
          <CartProvider>
            <CartConsumer />
          </CartProvider>
        </PizzeriaProvider>
      </OrderProvider>
    );

    fireEvent.click(screen.getByText('Aggiungi Margherita'));
    fireEvent.click(screen.getByText('Aggiungi Margherita'));

    await waitFor(() => {
      expect(screen.getByTestId('cart-count')).toHaveTextContent('1');
      expect(screen.getByTestId('total-price')).toHaveTextContent('18');
      expect(Number(screen.getByTestId('slots-count').textContent)).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByText('Calcola Totale Delivery'));
    await waitFor(() => {
      expect(screen.getByTestId('final-total')).toHaveTextContent('21.5');
    });

    fireEvent.click(screen.getByText('Invia Ordine Banco'));
    await waitFor(() => {
      expect(screen.getByTestId('cart-count')).toHaveTextContent('0');
      expect(screen.getByTestId('kds-orders-count')).toHaveTextContent('1');
      expect(screen.getByTestId('send-result').textContent).toMatch(/^\d{8}-\d{4}-1$/);
    });
  });

  it('blocca sendOrder con errore se un ingrediente risulta esaurito al check remoto', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);

      if (url.includes('/api/departments')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [{ id: 1, maxCapacity: 10, fixedTimeMinutes: null }],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/settings')) {
        return new Response(
          JSON.stringify({
            success: true,
            settings: {
              schedule_sunday: fullDaySchedule,
              schedule_monday: fullDaySchedule,
              schedule_tuesday: fullDaySchedule,
              schedule_wednesday: fullDaySchedule,
              schedule_thursday: fullDaySchedule,
              schedule_friday: fullDaySchedule,
              schedule_saturday: fullDaySchedule,
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/calendar')) {
        return new Response(
          JSON.stringify({ success: true, exceptions: [] }),
          { status: 200 }
        );
      }
      if (url.includes('/api/products')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                id: 1,
                name: 'Margherita',
                price: 7,
                category: { slug: 'pizze' },
                ingredients: [{ ingredientId: 10 }],
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/ingredients')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                id: 10,
                name: 'Mozzarella',
                price: 1,
                pricePerKg: 8,
                inStock: false,
                isSpecial: false,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/orders')) {
        return new Response(
          JSON.stringify({ success: true, orders: [] }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
      });
    });

    render(
      <OrderProvider>
        <PizzeriaProvider>
          <CartProvider>
            <CartConsumer />
          </CartProvider>
        </PizzeriaProvider>
      </OrderProvider>
    );

    fireEvent.click(screen.getByText('Aggiungi Margherita'));

    await waitFor(() => {
      expect(Number(screen.getByTestId('slots-count').textContent)).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByText('Invia Ordine Banco'));

    await waitFor(() => {
      expect(screen.getByTestId('cart-error').textContent).toContain(
        'Mozzarella'
      );
      expect(screen.getByTestId('cart-count')).toHaveTextContent('1');
    });
  });
});