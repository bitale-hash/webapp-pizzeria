//tests/unit/useAdminSettings.test.ts

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useAdminSettings } from "../../src/hooks/useAdminSettings";

describe("useAdminSettings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carica reparti e impostazioni salvate e aggiorna giorni, ritenzione e tipi di ordine", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === "/api/departments") {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            data: [{ id: 1, name: "Forno", maxCapacity: 10 }],
          }),
        });
      }
      if (url === "/api/settings") {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            settings: {
              completed_orders_retention_days: "45",
              order_types_config: JSON.stringify({
                enableCounterPickup: true,
                enableTableService: false,
                enableDelivery: true,
                tableServiceFee: 2,
                deliveryFee: 3,
                minDeliveryOrder: 20,
                totalTables: 15,
                maxDeliveryDistance: 7,
              }),
            },
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ success: true }),
      });
    });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useAdminSettings());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.departments).toHaveLength(1);
    expect(result.current.completedOrdersRetentionDays).toBe(45);
    expect(result.current.orderTypes.enableTableService).toBe(false);
    expect(result.current.orderTypes.maxDeliveryDistance).toBe(7);

    act(() => {
      result.current.handleDayChange("monday", "hasLunch", true);
      result.current.setCompletedOrdersRetentionDays(60);
      result.current.handleOrderTypeChange("deliveryFee", 4);
    });

    expect(result.current.schedule.monday?.hasLunch).toBe(true);
    expect(result.current.completedOrdersRetentionDays).toBe(60);
    expect(result.current.orderTypes.deliveryFee).toBe(4);
  });

  it("mostra modale di errore se nessun tipo di ordine è attivo al salvataggio e salva su POST ok", async () => {
    const fetchMock = vi.fn().mockImplementation(
      (url: string, init?: RequestInit) => {
        if (url === "/api/departments") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, data: [] }),
          });
        }
        if (url === "/api/settings" && !init?.method) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, settings: {} }),
          });
        }
        if (url === "/api/settings" && init?.method === "POST") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true }),
        });
      }
    );

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useAdminSettings());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.handleOrderTypeChange("enableCounterPickup", false);
      result.current.handleOrderTypeChange("enableTableService", false);
      result.current.handleOrderTypeChange("enableDelivery", false);
    });

    await act(async () => {
      await result.current.handleSave({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent);
    });

    expect(result.current.modalConfig.isOpen).toBe(true);
    expect(result.current.modalConfig.variant).toBe("danger");

    act(() => {
      result.current.closeModal();
      result.current.handleOrderTypeChange("enableCounterPickup", true);
    });

    await act(async () => {
      await result.current.handleSave({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent);
    });

    expect(result.current.modalConfig.isOpen).toBe(true);
    expect(result.current.modalConfig.variant).toBe("primary");
    expect(result.current.modalConfig.title).toBe("Salvataggio completato");
  });
});