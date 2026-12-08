//tests/context/OrderContext.test

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { OrderProvider, useOrders } from '../../src/context/OrderContext';

function Consumer() {
  const {
    orders,
    completedOrders,
    ovensConfig,
    isLoading,
    advanceOrderStatus,
    generateDailyOrderId,
  } = useOrders();

  if (isLoading) return <div>Caricamento...</div>;

  return (
    <div>
      <div data-testid="active-count">{orders.length}</div>
      <div data-testid="completed-count">{completedOrders.length}</div>
      <div data-testid="ovens-count">{ovensConfig.length}</div>
      <div data-testid="first-status">{orders[0]?.status ?? 'none'}</div>
      {orders[0] && (
        <button
          type="button"
          onClick={() => advanceOrderStatus(orders[0].id)}
        >
          Avanza stato
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          const el = document.getElementById('generated-id');
          if (el) el.textContent = generateDailyOrderId();
        }}
      >
        Genera ID
      </button>
      <span id="generated-id" />
    </div>
  );
}

describe('OrderContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lancia errore se useOrders è usato fuori da OrderProvider', () => {
    function Outside() {
      useOrders();
      return null;
    }

    expect(() => render(<Outside />)).toThrow(
      'useOrders deve essere usato all\'interno di un OrderProvider'
    );
  });

  it('carica ordini attivi, completati e configurazione forni e fa avanzare lo stato', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (method === 'GET' && url.includes('/api/settings')) {
        return new Response(
          JSON.stringify({
            success: true,
            settings: {
              oven_1: '12',
              oven_2: '8',
            },
          }),
          { status: 200 }
        );
      }

      if (method === 'GET' && url.includes('/api/orders')) {
        return new Response(
          JSON.stringify({
            success: true,
            orders: [
              {
                id: 'ord-1',
                customerName: 'Luca',
                items: [],
                status: 'pending',
                time: '20:00',
                totalPrice: 14,
                pickupTime: '20:30',
                orderType: 'delivery',
              },
              {
                id: 'ord-done',
                customerName: 'Anna',
                items: [],
                status: 'completed',
                time: '19:30',
                totalPrice: 20,
                pickupTime: '20:00',
                orderType: 'counter',
              },
            ],
          }),
          { status: 200 }
        );
      }

      if (method === 'PATCH' && url.includes('/api/orders/ord-1')) {
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
        });
      }

      return new Response(JSON.stringify({ success: false }), { status: 404 });
    });

    render(
      <OrderProvider>
        <Consumer />
      </OrderProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('active-count')).toHaveTextContent('1');
      expect(screen.getByTestId('completed-count')).toHaveTextContent('1');
      expect(screen.getByTestId('ovens-count')).toHaveTextContent('2');
      expect(screen.getByTestId('first-status')).toHaveTextContent('pending');
    });

    fireEvent.click(screen.getByText('Avanza stato'));

    await waitFor(() => {
      expect(screen.getByTestId('first-status')).toHaveTextContent('preparing');
    });
  });

  it('incrementa il contatore giornaliero in generateDailyOrderId', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/settings')) {
        return new Response(
          JSON.stringify({ success: true, settings: {} }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({ success: true, orders: [] }),
        { status: 200 }
      );
    });

    render(
      <OrderProvider>
        <Consumer />
      </OrderProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('active-count')).toHaveTextContent('0');
    });

    fireEvent.click(screen.getByText('Genera ID'));
    const firstId = document.getElementById('generated-id')?.textContent ?? '';
    expect(firstId.endsWith('-1')).toBe(true);

    fireEvent.click(screen.getByText('Genera ID'));
    const secondId = document.getElementById('generated-id')?.textContent ?? '';
    expect(secondId.endsWith('-2')).toBe(true);
  });
});