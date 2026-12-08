//tests/unit/useWaiterCheckout.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => {
  return {
    calculateFinalTotal: vi.fn(),
    setCartError: vi.fn(),
  };
});

vi.mock("../../src/context/CartContext", () => ({
  useCart: () => ({
    cartError: null,
    setCartError: mocks.setCartError,
    calculateFinalTotal: mocks.calculateFinalTotal,
  }),
}));

import {
  useWaiterCheckout,
  type SendWaiterOrderFn,
} from "../../src/hooks/useWaiterCheckout";

describe("hooks/useWaiterCheckout - Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.calculateFinalTotal.mockResolvedValue(28.5);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("inizializza i valori predefiniti e aggiorna displayTotal al variare dei coperti", async () => {
    mocks.calculateFinalTotal
      .mockResolvedValueOnce(20)
      .mockResolvedValueOnce(26);

    const sendOrder = vi.fn<SendWaiterOrderFn>().mockResolvedValue("ord-1");
    const { result } = renderHook(() =>
      useWaiterCheckout(20, sendOrder, ["20:00", "20:30"])
    );

    expect(result.current.tableNumber).toBe("1");
    expect(result.current.covers).toBe("1");

    await waitFor(() => {
      expect(result.current.displayTotal).toBe(20);
    });

    act(() => {
      result.current.setCovers("4");
    });

    await waitFor(() => {
      expect(mocks.calculateFinalTotal).toHaveBeenLastCalledWith("table", 4);
      expect(result.current.displayTotal).toBe(26);
    });
  });

  it("normalizza a 1 i coperti negativi, zero o non numerici", async () => {
    const sendOrder = vi.fn<SendWaiterOrderFn>().mockResolvedValue("ord-neg");
    const setIsCartOpen = vi.fn();

    const { result } = renderHook(() =>
      useWaiterCheckout(22, sendOrder, ["20:15"])
    );

    act(() => {
      result.current.setCovers("-4");
    });

    await waitFor(() => {
      expect(mocks.calculateFinalTotal).toHaveBeenLastCalledWith("table", 1);
    });

    await act(async () => {
      await result.current.handleWaiterSendOrder(setIsCartOpen);
    });

    expect(sendOrder).toHaveBeenCalledWith(
      "Tavolo 1 (Cameriere)",
      "20:15",
      expect.objectContaining({ covers: 1 })
    );
  });

  it("blocca l'invio se il numero di tavolo non è valido", async () => {
    const sendOrder = vi.fn<SendWaiterOrderFn>();
    const setIsCartOpen = vi.fn();

    const { result } = renderHook(() =>
      useWaiterCheckout(15, sendOrder, ["19:30"])
    );

    act(() => {
      result.current.setTableNumber("0");
    });

    await act(async () => {
      await result.current.handleWaiterSendOrder(setIsCartOpen);
    });

    expect(result.current.localError).toBe("Inserisci un numero di tavolo valido.");
    expect(sendOrder).not.toHaveBeenCalled();
    expect(setIsCartOpen).not.toHaveBeenCalled();
  });

  it("invia l'ordine con i metadati del tavolo, primo slot e coperti normalizzati, poi chiude il carrello", async () => {
    const sendOrder = vi.fn<SendWaiterOrderFn>().mockResolvedValue("ORDER-99");
    const setIsCartOpen = vi.fn();

    const { result } = renderHook(() =>
      useWaiterCheckout(32, sendOrder, ["21:00", "21:15"])
    );

    act(() => {
      result.current.setTableNumber("7");
      result.current.setCovers("0");
    });

    await act(async () => {
      await result.current.handleWaiterSendOrder(setIsCartOpen);
    });

    expect(mocks.setCartError).toHaveBeenCalledWith(null);
    expect(sendOrder).toHaveBeenCalledWith("Tavolo 7 (Cameriere)", "21:00", {
      orderType: "table",
      tableNumber: "7",
      deliveryAddress: null,
      covers: 1,
      isPaid: false,
      role: "cameriere",
    });
    expect(setIsCartOpen).toHaveBeenCalledWith(false);
    expect(result.current.isSubmitting).toBe(false);
    expect(result.current.localError).toBeNull();
  });

  it("gestisce risposte con prefisso 'ERRORE:' e eccezioni impreviste senza chiudere il carrello", async () => {
    const setIsCartOpen = vi.fn();

    const failingSendOrder = vi
      .fn<SendWaiterOrderFn>()
      .mockResolvedValueOnce("ERRORE: Tavolo già occupato")
      .mockRejectedValueOnce(new Error("Network error"));

    const { result } = renderHook(() =>
      useWaiterCheckout(18, failingSendOrder, [])
    );

    await act(async () => {
      await result.current.handleWaiterSendOrder(setIsCartOpen);
    });

    expect(result.current.localError).toBe("Tavolo già occupato");
    expect(setIsCartOpen).not.toHaveBeenCalled();
    expect(result.current.isSubmitting).toBe(false);

    await act(async () => {
      await result.current.handleWaiterSendOrder(setIsCartOpen);
    });

    expect(result.current.localError).toBe(
      "Errore imprevisto durante l'invio dell'ordine."
    );
    expect(setIsCartOpen).not.toHaveBeenCalled();
    expect(result.current.isSubmitting).toBe(false);
  });
});