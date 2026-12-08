//tests/unit/cleanup-orders.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    settingFindUnique: vi.fn(),
    orderDeleteMany: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    setting: {
      findUnique: mocks.settingFindUnique,
    },
    order: {
      deleteMany: mocks.orderDeleteMany,
    },
  },
}));

import { cleanupCompletedOrders } from "../../src/lib/cleanupOrders";

describe("lib/cleanupOrders - Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-10T12:00:00.000Z"));
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("usa il default di 24 ore se il setting non esiste ed elimina gli ordini 'ready' più vecchi", async () => {
    mocks.settingFindUnique.mockResolvedValueOnce(null);
    mocks.orderDeleteMany.mockResolvedValueOnce({ count: 3 });

    const res = await cleanupCompletedOrders();

    expect(res).toEqual({ success: true, deletedCount: 3 });
    expect(mocks.settingFindUnique).toHaveBeenCalledWith({
      where: { key: "completed_orders_retention_hours" },
    });
    expect(mocks.orderDeleteMany).toHaveBeenCalledWith({
      where: {
        status: "ready",
        createdAt: {
          lte: new Date("2026-06-09T12:00:00.000Z"),
        },
      },
    });
  });

  it("rispetta un valore personalizzato di retention hours dal database", async () => {
    mocks.settingFindUnique.mockResolvedValueOnce({
      key: "completed_orders_retention_hours",
      value: "6",
    });
    mocks.orderDeleteMany.mockResolvedValueOnce({ count: 1 });

    const res = await cleanupCompletedOrders();

    expect(res).toEqual({ success: true, deletedCount: 1 });
    expect(mocks.orderDeleteMany).toHaveBeenCalledWith({
      where: {
        status: "ready",
        createdAt: {
          lte: new Date("2026-06-10T06:00:00.000Z"),
        },
      },
    });
  });

  it("fa fallback a 24 ore se il valore salvato è non numerico, NaN o negativo", async () => {
    mocks.settingFindUnique
      .mockResolvedValueOnce({
        key: "completed_orders_retention_hours",
        value: "non-valido",
      })
      .mockResolvedValueOnce({
        key: "completed_orders_retention_hours",
        value: "-12",
      });
    mocks.orderDeleteMany.mockResolvedValue({ count: 0 });

    await cleanupCompletedOrders();
    expect(mocks.orderDeleteMany).toHaveBeenLastCalledWith({
      where: {
        status: "ready",
        createdAt: {
          lte: new Date("2026-06-09T12:00:00.000Z"),
        },
      },
    });

    await cleanupCompletedOrders();
    expect(mocks.orderDeleteMany).toHaveBeenLastCalledWith({
      where: {
        status: "ready",
        createdAt: {
          lte: new Date("2026-06-09T12:00:00.000Z"),
        },
      },
    });
  });

  it("restituisce { success: false, error } in caso di errore Prisma", async () => {
    const dbError = new Error("Delete failed");
    mocks.settingFindUnique.mockRejectedValueOnce(dbError);

    const res = await cleanupCompletedOrders();

    expect(res).toEqual({ success: false, error: dbError });
  });
});