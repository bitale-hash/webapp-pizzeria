//tests/context/PizzeriaContext.test

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { PizzeriaProvider, usePizzeria } from '../../src/context/PizzeriaContext';

function Consumer() {
  const {
    menu,
    ingredients,
    categories,
    departments,
    isLoading,
    isProductAvailable,
    toggleIngredientStock,
    deleteProduct,
  } = usePizzeria();

  if (isLoading) return <div>Caricamento...</div>;

  const firstProduct = menu[0];

  return (
    <div>
      <div data-testid="menu-count">{menu.length}</div>
      <div data-testid="ingredients-count">{ingredients.length}</div>
      <div data-testid="categories-count">{categories.length}</div>
      <div data-testid="departments-count">{departments.length}</div>
      {firstProduct && (
        <>
          <div data-testid="first-available">
            {String(isProductAvailable(firstProduct))}
          </div>
          <button
            type="button"
            onClick={() => deleteProduct(firstProduct.id)}
          >
            Elimina primo prodotto
          </button>
        </>
      )}
      {ingredients[0] && (
        <button
          type="button"
          onClick={() => toggleIngredientStock(ingredients[0].id)}
        >
          Toggle stock
        </button>
      )}
    </div>
  );
}

describe('PizzeriaContext', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lancia errore se usePizzeria è usato fuori da PizzeriaProvider', () => {
    function Outside() {
      usePizzeria();
      return null;
    }

    expect(() => render(<Outside />)).toThrow(
      "usePizzeria deve essere usato all'interno di un PizzeriaProvider"
    );
  });

  it('carica menu, ingredienti, categorie e reparti all’avvio e calcola isProductAvailable', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async (input) => {
        const url = String(input);
        if (url.includes('/api/products')) {
          return new Response(
            JSON.stringify({
              success: true,
              data: [
                {
                  id: 10,
                  name: 'Margherita',
                  description: 'Classica',
                  price: 7,
                  image_url: '/margherita.jpg',
                  category: { slug: 'pizze' },
                  ingredients: [{ ingredientId: 1 }],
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
                  id: 1,
                  name: 'Mozzarella',
                  price: 1.5,
                  pricePerKg: 9,
                  inStock: false,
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
                  id: 2,
                  name: 'Pizze',
                  slug: 'pizze',
                  hasIngredients: true,
                },
              ],
            }),
            { status: 200 }
          );
        }
        if (url.includes('/api/departments')) {
          return new Response(
            JSON.stringify({
              success: true,
              departments: [{ id: 1, name: 'Cucina' }],
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ success: false }), {
          status: 404,
        });
      }
    );

    render(
      <PizzeriaProvider>
        <Consumer />
      </PizzeriaProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('menu-count')).toHaveTextContent('1');
      expect(screen.getByTestId('ingredients-count')).toHaveTextContent('1');
      expect(screen.getByTestId('categories-count')).toHaveTextContent('1');
      expect(screen.getByTestId('departments-count')).toHaveTextContent('1');
      expect(screen.getByTestId('first-available')).toHaveTextContent('false');
    });

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('aggiorna inStock tramite toggleIngredientStock e rimuove un prodotto con deleteProduct', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';

        if (method === 'GET' && url.includes('/api/products')) {
          return new Response(
            JSON.stringify({
              success: true,
              data: [
                {
                  id: 10,
                  name: 'Margherita',
                  price: 7,
                  category: { slug: 'pizze' },
                  ingredients: [{ ingredientId: 1 }],
                },
              ],
            }),
            { status: 200 }
          );
        }
        if (method === 'GET' && url.includes('/api/ingredients')) {
          return new Response(
            JSON.stringify({
              success: true,
              data: [
                {
                  id: 1,
                  name: 'Mozzarella',
                  price: 1.5,
                  pricePerKg: 9,
                  inStock: false,
                  isSpecial: false,
                },
              ],
            }),
            { status: 200 }
          );
        }
        if (method === 'GET' && url.includes('/api/categories')) {
          return new Response(JSON.stringify({ success: true, data: [] }), {
            status: 200,
          });
        }
        if (method === 'GET' && url.includes('/api/departments')) {
          return new Response(
            JSON.stringify({ success: true, departments: [] }),
            { status: 200 }
          );
        }
        if (method === 'PUT' && url.includes('/api/ingredients/1')) {
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
          });
        }
        if (method === 'DELETE' && url.includes('/api/products/10')) {
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
          });
        }

        return new Response(JSON.stringify({ success: false }), {
          status: 404,
        });
      }
    );

    render(
      <PizzeriaProvider>
        <Consumer />
      </PizzeriaProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('first-available')).toHaveTextContent('false');
    });

    fireEvent.click(screen.getByText('Toggle stock'));

    await waitFor(() => {
      expect(screen.getByTestId('first-available')).toHaveTextContent('true');
    });

    fireEvent.click(screen.getByText('Elimina primo prodotto'));

    await waitFor(() => {
      expect(screen.getByTestId('menu-count')).toHaveTextContent('0');
    });
  });
});