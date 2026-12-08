//tests/unit/useCalendarManager.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useCalendarManager } from "../../src/hooks/useCalendarManager";

describe("useCalendarManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carica calendario e impostazioni, naviga tra i mesi e salva un'eccezione con POST", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url: string, init?: RequestInit) => {
        if (url === "/api/calendar" && init?.method === "POST") {
          const payload = JSON.parse(String(init.body));
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, exception: payload }),
          });
        }
        if (url === "/api/calendar") {
          return Promise.resolve({
            ok: true,
            json: async () => ({
              success: true,
              exceptions: [
                {
                  date: "2026-12-08",
                  isClosed: true,
                  hasLunch: false,
                  hasDinner: false,
                  reason: "Immacolata",
                },
              ],
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            settings: { defaultLunchOpen: "12:00", defaultDinnerOpen: "19:00" },
          }),
        });
      });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() =>
      useCalendarManager(new Date(2026, 11, 1))
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    const dec8 = result.current.cells.find(
      (c) => c.type === "day" && c.dateString === "2026-12-08"
    );
    expect(dec8 && dec8.type === "day" && dec8.isEffectivelyClosed).toBe(true);

    await act(async () => {
      await result.current.handleSaveModal({
        date: "2026-12-08",
        isClosed: false,
        hasLunch: false,
        hasDinner: true,
        dinnerOpen: "19:00",
        dinnerClose: "23:00",
        reason: "Solo cena",
      });
    });

    const updatedDec8 = result.current.cells.find(
      (c) => c.type === "day" && c.dateString === "2026-12-08"
    );
    expect(
      updatedDec8 && updatedDec8.type === "day" && updatedDec8.isEffectivelyClosed
    ).toBe(false);

    const initialMonth = result.current.currentDate.getMonth();
    act(() => {
      result.current.nextMonth();
    });
    expect(result.current.currentDate.getMonth()).toBe((initialMonth + 1) % 12);

    act(() => {
      result.current.prevMonth();
    });
    expect(result.current.currentDate.getMonth()).toBe(initialMonth);
  });

  it("imposta errorMessage se una delle API fallisce", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === "/api/calendar") {
        return Promise.resolve({
          ok: false,
          status: 500,
          json: async () => ({ success: false, error: "Errore API calendario" }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ success: true, settings: {} }),
      });
    });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useCalendarManager());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.errorMessage).toBe("Errore API calendario");
  });
});