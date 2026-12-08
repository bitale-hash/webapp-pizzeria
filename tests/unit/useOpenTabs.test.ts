//tests/unit/useOpenTabs.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => {
  return {
    fetchMock: vi.fn(),
    alertMock: vi.fn(),
  };
});

import { useOpenTabs, type OpenTabOrder } from "../../src/hooks/useOpenTabs";

describe("hooks/useOpenTabs - Unit Tests", () => {
  const sampleOrders: OpenTabOrder[] = [
    {
      id: "ord-open",
      tableNumber: "3",
      customerName: "Tavolo 3",
      totalPrice: 34,
      items: [
        {
          id: 101,
          name: "Margherita",
          unitPrice: 8,
          quantity: 2,
          quantityPaid: 1,
        },
        {
          id: 102,
          name: "Servizio",
          notes: "Coperto",
          price: 2,
          quantity: 2,
          quantityPaid: 0,
        },
      ],
    },
    {
      id: "ord-fully-paid",
      tableNumber: "5",
      customerName: "Tavolo 5",
      totalPrice: 16,
      items: [
        {
          id: 201,
          name: "Diavola",
          unitPrice: 8,
          quantity: 2,
          quantityPaid: 2,
        },
      ],
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetchMock);
    vi.stubGlobal("alert", mocks.alertMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("carica gli ordini e filtra solo quelli con articoli non completamente pagati", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, orders: sampleOrders }),
    });

    const { result } = renderHook(() => useOpenTabs());

    expect(result.current.loading).toBe(true);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.orders.map((o) => o.id)).toEqual(["ord-open"]);
  });

  it("gestisce in sicurezza ordini senza items o risposte HTTP non-OK in fetchOpenTabs", async () => {
    mocks.fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          orders: [
            { id: "ord-no-items", tableNumber: "1", totalPrice: 0, items: null },
            ...sampleOrders,
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ success: false }),
      });

    const { result, rerender } = renderHook(() => useOpenTabs());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.orders.map((o) => o.id)).toEqual(["ord-open"]);

    rerender();
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
  });

  it("limita la selezione quantità tra 0 e la quota residua non pagata e genera il riepilogo", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, orders: sampleOrders }),
    });

    const { result } = renderHook(() => useOpenTabs());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.setSelectedOrder(sampleOrders[0]);
      result.current.handleQuantityChange(101, 5, 2, 1);
      result.current.handleQuantityChange(102, 2, 2, 0);
      result.current.handleQuantityChange(101, -10, 2, 1);
    });

    expect(result.current.paymentSelection[101]).toBe(0);
    expect(result.current.paymentSelection[102]).toBe(2);

    act(() => {
      result.current.handleQuantityChange(101, 1, 2, 1);
    });

    const summary = result.current.getSelectedItemsSummary();
    expect(summary).toEqual([
      "1x Margherita - € 8.00",
      "2x Coperto - € 4.00",
      "-------------------",
      "Totale da Incassare: € 12.00",
    ]);
  });

  it("avvisa con alert se si conferma il pagamento senza articoli selezionati", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, orders: sampleOrders }),
    });

    const { result } = renderHook(() => useOpenTabs());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.setSelectedOrder(sampleOrders[0]);
      result.current.setIsConfirmOpen(true);
    });

    await act(async () => {
      await result.current.handlePaySelected();
    });

    expect(mocks.alertMock).toHaveBeenCalledWith(
      "Seleziona almeno un articolo da pagare."
    );
    expect(result.current.isConfirmOpen).toBe(false);
    expect(mocks.fetchMock).toHaveBeenCalledTimes(1);
  });

  it("invia PATCH /api/orders/pay, resetta lo stato e aggiorna la lista in caso di successo", async () => {
    mocks.fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, orders: sampleOrders }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, orders: [] }),
      });

    const { result } = renderHook(() => useOpenTabs());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.setSelectedOrder(sampleOrders[0]);
      result.current.handleQuantityChange(101, 1, 2, 1);
      result.current.setIsConfirmOpen(true);
    });

    await act(async () => {
      await result.current.handlePaySelected();
    });

    expect(mocks.fetchMock).toHaveBeenNthCalledWith(2, "/api/orders/pay", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: "ord-open",
        itemsToPay: [{ orderItemId: 101, quantityToPay: 1 }],
      }),
    });

    await waitFor(() => {
      expect(result.current.selectedOrder).toBeNull();
      expect(result.current.paymentSelection).toEqual({});
      expect(result.current.isConfirmOpen).toBe(false);
      expect(result.current.submitting).toBe(false);
      expect(result.current.orders).toEqual([]);
    });
  });

  it("mostra alert di errore se /api/orders/pay risponde con errore o JSON non valido", async () => {
    mocks.fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, orders: sampleOrders }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ success: false, error: "Quantità non valida" }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => {
          throw new SyntaxError("Invalid JSON");
        },
      });

    const { result } = renderHook(() => useOpenTabs());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.setSelectedOrder(sampleOrders[0]);
      result.current.handleQuantityChange(101, 1, 2, 1);
    });

    await act(async () => {
      await result.current.handlePaySelected();
    });
    expect(mocks.alertMock).toHaveBeenCalledWith("Errore: Quantità non valida");
    expect(result.current.submitting).toBe(false);

    await act(async () => {
      await result.current.handlePaySelected();
    });
    expect(mocks.alertMock).toHaveBeenCalledWith(
      "Errore: Impossibile registrare il pagamento."
    );
    expect(result.current.submitting).toBe(false);
  });
});