//tests/unit/useGuestCheckout.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const mocks = vi.hoisted(() => {
  return {
    fetchMock: vi.fn(),
    alertMock: vi.fn(),
    clearCart: vi.fn(),
    setIsCartOpen: vi.fn(),
  };
});

import { useGuestCheckout } from "../../src/hooks/useGuestCheckout";

describe("hooks/useGuestCheckout - Unit Tests", () => {
  const sampleCart = [
    { id: 1, name: "Margherita", price: 8, quantity: 1 },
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

  it("blocca l'invio se l'utente non è autenticato, se il carrello è vuoto o se manca il nome", async () => {
    const { result, rerender } = renderHook(
      ({ user, cart }) =>
        useGuestCheckout(
          user,
          cart,
          16,
          "20:00",
          mocks.clearCart,
          mocks.setIsCartOpen
        ),
      { initialProps: { user: null as any, cart: sampleCart } }
    );

    let res: unknown;
    await act(async () => {
      res = await result.current.handleSendOrderForGuest("Mario Rossi");
    });
    expect(res).toBeNull();
    expect(mocks.alertMock).toHaveBeenCalledWith(
      "Devi effettuare l'accesso o registrarti per inviare l'ordine!"
    );
    expect(mocks.fetchMock).not.toHaveBeenCalled();

    rerender({ user: { id: "u-1", name: "Mario" }, cart: [] });
    await act(async () => {
      res = await result.current.handleSendOrderForGuest("Mario Rossi");
    });
    expect(res).toBeNull();
    expect(mocks.alertMock).toHaveBeenCalledWith("Il carrello è vuoto!");
    expect(mocks.fetchMock).not.toHaveBeenCalled();

    rerender({ user: { id: "u-1", name: "Mario" }, cart: sampleCart });
    await act(async () => {
      res = await result.current.handleSendOrderForGuest("   ");
    });
    expect(res).toBeNull();
    expect(mocks.alertMock).toHaveBeenCalledWith("Inserisci il nome per l’ordine.");
    expect(mocks.fetchMock).not.toHaveBeenCalled();
  });

  it("invia l'ordine, svuota il carrello e chiude la modale in caso di successo", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ orderId: "ORD-123" }),
    });

    const { result } = renderHook(() =>
      useGuestCheckout(
        { id: "u-1", name: "Mario" },
        sampleCart,
        8,
        "20:00",
        mocks.clearCart,
        mocks.setIsCartOpen
      )
    );

    let orderId: unknown;
    await act(async () => {
      orderId = await result.current.handleSendOrderForGuest("  Mario Rossi  ", "20:30");
    });

    expect(orderId).toBe("ORD-123");
    expect(mocks.fetchMock).toHaveBeenCalledWith("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: "u-1",
        customerName: "Mario Rossi",
        pickupTime: "20:30",
        items: sampleCart,
        total: 8,
        totalPrice: 8,
        status: "In attesa",
      }),
    });
    expect(mocks.clearCart).toHaveBeenCalledTimes(1);
    expect(mocks.setIsCartOpen).toHaveBeenCalledWith(false);
    expect(mocks.alertMock).toHaveBeenCalledWith(
      "Ordine inviato con successo al pizzaiolo! 🍕"
    );
    expect(result.current.isSubmitting).toBe(false);
  });

  it("impedisce doppi invii contemporanei mentre la richiesta è in corso", async () => {
    let resolveFetch!: (value: unknown) => void;
    const pendingFetch = new Promise((resolve) => {
      resolveFetch = resolve;
    });
    mocks.fetchMock.mockReturnValueOnce(pendingFetch);

    const { result } = renderHook(() =>
      useGuestCheckout(
        { id: "u-1", name: "Mario" },
        sampleCart,
        8,
        "20:00",
        mocks.clearCart,
        mocks.setIsCartOpen
      )
    );

    let firstPromise!: Promise<unknown>;
    let secondResult!: unknown;

    act(() => {
      firstPromise = result.current.handleSendOrderForGuest("Mario Rossi");
    });

    expect(result.current.isSubmitting).toBe(true);

    await act(async () => {
      secondResult = await result.current.handleSendOrderForGuest("Mario Rossi");
    });

    expect(secondResult).toBeNull();
    expect(mocks.fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFetch({
        ok: true,
        json: async () => ({ orderId: "ORD-999" }),
      });
      await firstPromise;
    });

    expect(result.current.isSubmitting).toBe(false);
  });

  it("gestisce risposte non-OK (con o senza messaggio errore), JSON non valido e errori di rete", async () => {
    mocks.fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: "Locale chiuso" }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => {
          throw new SyntaxError("Invalid JSON");
        },
      })
      .mockRejectedValueOnce(new Error("Network error"));

    const { result } = renderHook(() =>
      useGuestCheckout(
        { id: "u-1", name: "Mario" },
        sampleCart,
        NaN,
        "20:00",
        mocks.clearCart,
        mocks.setIsCartOpen
      )
    );

    await act(async () => {
      const res = await result.current.handleSendOrderForGuest("Mario Rossi");
      expect(res).toBeNull();
    });
    expect(mocks.alertMock).toHaveBeenCalledWith("Locale chiuso");
    expect(mocks.clearCart).not.toHaveBeenCalled();

    await act(async () => {
      const res = await result.current.handleSendOrderForGuest("Mario Rossi");
      expect(res).toBeNull();
    });
    expect(mocks.alertMock).toHaveBeenCalledWith("Errore durante l'invio dell'ordine.");

    await act(async () => {
      const res = await result.current.handleSendOrderForGuest("Mario Rossi");
      expect(res).toBeNull();
    });
    expect(mocks.alertMock).toHaveBeenCalledWith("Errore di connessione.");
    expect(mocks.setIsCartOpen).not.toHaveBeenCalled();
  });
});