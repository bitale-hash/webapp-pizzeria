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

  it("usa il default di 2160 ore (90 giorni) se i setting non esistono ed elimina gli ordini 'completed' più vecchi", async () => {
    mocks.settingFindUnique.mockResolvedValue(null);
    mocks.orderDeleteMany.mockResolvedValueOnce({ count: 3 });

    const res = await cleanupCompletedOrders();

    expect(res).toEqual({ success: true, deletedCount: 3 });
    expect(mocks.settingFindUnique).toHaveBeenCalledWith({
      where: { key: "completed_orders_retention_days" },
    });
    expect(mocks.settingFindUnique).toHaveBeenCalledWith({
      where: { key: "completed_orders_retention_hours" },
    });
    expect(mocks.orderDeleteMany).toHaveBeenCalledWith({
      where: {
        status: "completed",
        createdAt: {
          lte: new Date(new Date("2026-06-10T12:00:00.000Z").getTime() - 2160 * 60 * 60 * 1000),
        },
      },
    });
  });

  it("rispetta completed_orders_retention_hours se daysSetting non è presente", async () => {
    mocks.settingFindUnique.mockImplementation(({ where }: { where: { key: string } }) => {
      if (where.key === "completed_orders_retention_hours") {
        return Promise.resolve({
          key: "completed_orders_retention_hours",
          value: "6",
        });
      }
      return Promise.resolve(null);
    });
    mocks.orderDeleteMany.mockResolvedValueOnce({ count: 1 });

    const res = await cleanupCompletedOrders();

    expect(res).toEqual({ success: true, deletedCount: 1 });
    expect(mocks.orderDeleteMany).toHaveBeenCalledWith({
      where: {
        status: "completed",
        createdAt: {
          lte: new Date("2026-06-10T06:00:00.000Z"),
        },
      },
    });
  });

  it("rispetta completed_orders_retention_days convertendolo in ore", async () => {
    mocks.settingFindUnique.mockImplementation(({ where }: { where: { key: string } }) => {
      if (where.key === "completed_orders_retention_days") {
        return Promise.resolve({
          key: "completed_orders_retention_days",
          value: "2",
        });
      }
      return Promise.resolve(null);
    });
    mocks.orderDeleteMany.mockResolvedValueOnce({ count: 2 });

    const res = await cleanupCompletedOrders();

    expect(res).toEqual({ success: true, deletedCount: 2 });
    expect(mocks.orderDeleteMany).toHaveBeenCalledWith({
      where: {
        status: "completed",
        createdAt: {
          lte: new Date("2026-06-08T12:00:00.000Z"),
        },
      },
    });
  });

  it("fa fallback a 2160 ore se il valore salvato è non numerico, NaN o negativo", async () => {
    const expectedCutoff = new Date(
      new Date("2026-06-10T12:00:00.000Z").getTime() - 2160 * 60 * 60 * 1000
    );

    mocks.settingFindUnique.mockImplementation(({ where }: { where: { key: string } }) => {
      if (where.key === "completed_orders_retention_hours") {
        return Promise.resolve({
          key: "completed_orders_retention_hours",
          value: "non-valido",
        });
      }
      return Promise.resolve(null);
    });
    mocks.orderDeleteMany.mockResolvedValue({ count: 0 });

    await cleanupCompletedOrders();
    expect(mocks.orderDeleteMany).toHaveBeenLastCalledWith({
      where: {
        status: "completed",
        createdAt: { lte: expectedCutoff },
      },
    });

    mocks.settingFindUnique.mockImplementation(({ where }: { where: { key: string } }) => {
      if (where.key === "completed_orders_retention_hours") {
        return Promise.resolve({
          key: "completed_orders_retention_hours",
          value: "-12",
        });
      }
      return Promise.resolve(null);
    });

    await cleanupCompletedOrders();
    expect(mocks.orderDeleteMany).toHaveBeenLastCalledWith({
      where: {
        status: "completed",
        createdAt: { lte: expectedCutoff },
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