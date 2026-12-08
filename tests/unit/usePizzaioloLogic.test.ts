//tests/unit/usePizzaioloLogic.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => {
  return {
    useAuth: vi.fn(),
    usePizzeria: vi.fn(),
    useOrders: vi.fn(),
    advanceOrderStatus: vi.fn(),
    fetchOrders: vi.fn(),
    fetchMock: vi.fn(),
  };
});

vi.mock("../../src/context/AuthContext", () => ({
  useAuth: mocks.useAuth,
}));

vi.mock("../../src/context/PizzeriaContext", () => ({
  usePizzeria: mocks.usePizzeria,
}));

vi.mock("../../src/context/OrderContext", () => ({
  useOrders: mocks.useOrders,
}));

import { usePizzaioloLogic } from "../../src/hooks/usePizzaioloLogic";

describe("hooks/usePizzaioloLogic - Unit Tests", () => {
  const baseOrders = [
    {
      id: "ord-pending-late",
      status: "pending",
      pickupTime: "21:00",
      items: [{ id: "i1", name: "Margherita", departmentId: 1 }],
    },
    {
      id: "ord-baking-no-dest",
      status: "baking",
      pickupTime: "20:30",
      deliveryAddress: null,
      tableNumber: null,
      items: [{ id: "i2", name: "Diavola", departmentId: 1 }],
    },
    {
      id: "ord-baking-with-table",
      status: "baking",
      pickupTime: "20:15",
      tableNumber: "4",
      items: [{ id: "i3", name: "Capricciosa", departmentId: 2 }],
    },
    {
      id: "ord-ready",
      status: "ready",
      pickupTime: "19:45",
      items: [{ id: "i4", name: "Marinara", departmentId: 1 }],
    },
    {
      id: "ord-completed",
      status: "completed",
      pickupTime: "19:00",
      items: [{ id: "i5", name: "Quattro Stagioni", departmentId: 1 }],
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});

    mocks.useAuth.mockReturnValue({
      user: { id: "u-pizzaiolo", role: "pizzaiolo" },
    });

    mocks.usePizzeria.mockReturnValue({
      menu: [{ id: 10, categoryId: 20 }],
      categories: [{ id: 20, departmentId: 2 }],
      departments: [
        { id: 1, name: "Forno Pizze" },
        { id: 2, name: "Friggitoria" },
      ],
    });

    mocks.useOrders.mockReturnValue({
      orders: baseOrders,
      completedOrders: [{ id: "ord-completed", status: "completed" }],
      advanceOrderStatus: mocks.advanceOrderStatus,
      fetchOrders: mocks.fetchOrders,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("filtra e ordina gli ordini attivi dando priorità a preparing/baking e filtrando per reparto", () => {
    const { result } = renderHook(() => usePizzaioloLogic());

    expect(result.current.sortedOrders.map((o) => o.id)).toEqual([
      "ord-baking-with-table",
      "ord-baking-no-dest",
      "ord-pending-late",
    ]);

    act(() => {
      result.current.setSelectedDepartmentFilter(2);
    });

    expect(result.current.sortedOrders.map((o) => o.id)).toEqual([
      "ord-baking-with-table",
    ]);
  });

  it("gestisce l'avanzamento stati: pending -> preparing diretto e baking con o senza destinazione", () => {
    const { result } = renderHook(() => usePizzaioloLogic());

    act(() => {
      result.current.handleAdvanceClick("ord-pending-late", "pending");
    });
    expect(mocks.advanceOrderStatus).toHaveBeenCalledWith(
      "ord-pending-late",
      "preparing"
    );

    act(() => {
      result.current.handleAdvanceClick("ord-baking-no-dest", "baking");
    });
    expect(result.current.confirmModal).toEqual({
      isOpen: true,
      orderId: "ord-baking-no-dest",
      targetStatus: "completed",
    });

    act(() => {
      result.current.handleConfirmAction();
    });
    expect(mocks.advanceOrderStatus).toHaveBeenCalledWith(
      "ord-baking-no-dest",
      "completed"
    );
    expect(result.current.confirmModal.isOpen).toBe(false);

    act(() => {
      result.current.handleAdvanceClick("ord-baking-with-table", "baking");
    });
    expect(result.current.confirmModal).toEqual({
      isOpen: true,
      orderId: "ord-baking-with-table",
      targetStatus: "ready",
    });
  });

  it("apre il modal di ritardo con il conteggio idoneo e invia /api/orders/delay-all", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true }),
    });
    mocks.fetchOrders.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => usePizzaioloLogic());

    act(() => {
      result.current.handleDelayAllOrders();
    });

    expect(result.current.delayModal).toEqual({
      isOpen: true,
      minutes: 15,
      eligibleCount: 3,
    });

    await act(async () => {
      await result.current.handleConfirmDelayAllOrders();
    });

    expect(mocks.fetchMock).toHaveBeenCalledWith(
      "/api/orders/delay-all",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
    );

    await waitFor(() => {
      expect(mocks.fetchOrders).toHaveBeenCalled();
      expect(result.current.delayModal.isOpen).toBe(false);
    });
  });

  it("mostra un messaggio di errore se /api/orders/delay-all fallisce o restituisce errore", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ success: false, error: "Cucina sovraccarica" }),
    });

    const { result } = renderHook(() => usePizzaioloLogic());

    act(() => {
      result.current.handleDelayAllOrders();
    });

    await act(async () => {
      await result.current.handleConfirmDelayAllOrders();
    });

    expect(result.current.delayFeedback).toBe("Cucina sovraccarica");
    expect(result.current.delayModal.isOpen).toBe(true);
    expect(result.current.isDelayingOrders).toBe(false);
  });

  it("gestisce corpo non JSON o errore di rete su /api/orders/delay-all con messaggio chiaro", async () => {
    mocks.fetchMock
      .mockResolvedValueOnce({
        ok: false,
        json: async () => {
          throw new SyntaxError("Unexpected token");
        },
      })
      .mockRejectedValueOnce(new Error("Connection refused"));

    const { result } = renderHook(() => usePizzaioloLogic());

    act(() => {
      result.current.handleDelayAllOrders();
    });

    await act(async () => {
      await result.current.handleConfirmDelayAllOrders();
    });

    expect(result.current.delayFeedback).toBe(
      "Errore durante il posticipo degli ordini."
    );
    expect(result.current.delayModal.isOpen).toBe(true);

    await act(async () => {
      await result.current.handleConfirmDelayAllOrders();
    });

    expect(result.current.delayFeedback).toBe(
      "Errore di rete durante il posticipo degli ordini."
    );
    expect(result.current.isDelayingOrders).toBe(false);
  });

  it("gestisce in sicurezza AudioContext e lo chiude quando aumentano gli ordini in attesa", async () => {
    const closeMock = vi.fn().mockResolvedValue(undefined);
    const AudioContextMock = vi.fn().mockImplementation(function () {
      return {
        currentTime: 0,
        destination: {},
        createOscillator: () => ({
          type: "sine",
          frequency: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }),
        createGain: () => ({
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        }),
        close: closeMock,
      };
    });

    vi.stubGlobal("AudioContext", AudioContextMock);

    mocks.useOrders.mockReturnValue({
      orders: [],
      completedOrders: [],
      advanceOrderStatus: mocks.advanceOrderStatus,
      fetchOrders: mocks.fetchOrders,
    });

    const { rerender } = renderHook(() => usePizzaioloLogic());

    mocks.useOrders.mockReturnValue({
      orders: [
        { id: "ord-new", status: "pending", pickupTime: "20:00", items: [] },
      ],
      completedOrders: [],
      advanceOrderStatus: mocks.advanceOrderStatus,
      fetchOrders: mocks.fetchOrders,
    });

    rerender();

    await waitFor(() => {
      expect(AudioContextMock).toHaveBeenCalledTimes(1);
      expect(closeMock).toHaveBeenCalledTimes(1);
    });
  });
});