//tests/unit/coupon-automation.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  const couponTemplateMock = {
    findMany: vi.fn(),
    findUnique: vi.fn(),
  };

  const userMock = {
    findMany: vi.fn(),
  };

  const userCouponMock = {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
  };

  const transactionMock = vi.fn();

  return {
    couponTemplateMock,
    userMock,
    userCouponMock,
    transactionMock,
  };
});

vi.mock("../../src/lib/prisma", () => {
  const txClient = {
    userCoupon: mocks.userCouponMock,
  };
  return {
    prisma: {
      couponTemplate: mocks.couponTemplateMock,
      user: mocks.userMock,
      userCoupon: mocks.userCouponMock,
      $transaction: mocks.transactionMock.mockImplementation(
        async (cb: (tx: typeof txClient) => unknown) => {
          return cb(txClient);
        }
      ),
    },
  };
});

import {
  runReEngagementCoupons,
  broadcastPromoCoupon,
} from "../../src/lib/couponAutomation";

const {
  couponTemplateMock,
  userMock,
  userCouponMock,
  transactionMock,
} = mocks;

describe("lib/couponAutomation - Unit Tests", () => {
  const now = new Date("2026-06-15T10:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    transactionMock.mockImplementation(
      async (cb: (tx: { userCoupon: typeof userCouponMock }) => unknown) =>
        cb({ userCoupon: userCouponMock })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("runReEngagementCoupons assegna il coupon solo ai clienti inattivi oltre inactiveDays e rispetta cooldown", async () => {
    couponTemplateMock.findMany.mockResolvedValue([
      {
        id: "tpl-1",
        title: "Ci manchi",
        source: "RE_ENGAGEMENT",
        isActive: true,
        inactiveDays: 30,
        cooldownDays: 60,
        validityDays: 14,
        discountAmount: 5,
        minOrderAmount: 20,
      },
    ]);

    userMock.findMany.mockResolvedValue([
      {
        id: "u-inactive",
        email: "mario@example.it",
        lastOrderAt: new Date("2026-05-01T10:00:00.000Z"),
        createdAt: new Date("2026-01-01T10:00:00.000Z"),
      },
      {
        id: "u-recent",
        email: "luca@example.it",
        lastOrderAt: new Date("2026-06-05T10:00:00.000Z"),
        createdAt: new Date("2026-01-01T10:00:00.000Z"),
      },
      {
        id: "u-cooldown",
        email: "anna@example.it",
        lastOrderAt: null,
        createdAt: new Date("2026-04-16T10:00:00.000Z"),
      },
    ]);

    userCouponMock.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "existing-coupon" });

    userCouponMock.create.mockResolvedValue({
      id: "c-1",
      code: "TORNA-ABCDEF",
      expiresAt: new Date("2026-06-29T10:00:00.000Z"),
    });

    const res = await runReEngagementCoupons(now);

    expect(res.evaluatedTemplates).toBe(1);
    expect(res.evaluatedClients).toBe(3);
    expect(res.issuedCount).toBe(1);
    expect(res.skippedCooldownOrExisting).toBe(1);
    expect(res.issued).toEqual([
      {
        userId: "u-inactive",
        email: "mario@example.it",
        templateId: "tpl-1",
        templateTitle: "Ci manchi",
        code: "TORNA-ABCDEF",
        expiresAt: new Date("2026-06-29T10:00:00.000Z"),
      },
    ]);
  });

  it("valuta più template RE_ENGAGEMENT in sequenza e gestisce il doppio controllo nella transazione", async () => {
    couponTemplateMock.findMany.mockResolvedValue([
      {
        id: "tpl-30",
        title: "30 giorni",
        source: "RE_ENGAGEMENT",
        isActive: true,
        inactiveDays: 30,
        cooldownDays: 0,
        validityDays: 7,
        discountAmount: 5,
        minOrderAmount: 20,
      },
      {
        id: "tpl-60",
        title: "60 giorni",
        source: "RE_ENGAGEMENT",
        isActive: true,
        inactiveDays: 60,
        cooldownDays: 0,
        validityDays: 14,
        discountAmount: 10,
        minOrderAmount: 30,
      },
    ]);

    userMock.findMany.mockResolvedValue([
      {
        id: "u-1",
        email: "cliente@example.it",
        lastOrderAt: new Date("2026-03-01T10:00:00.000Z"),
        createdAt: new Date("2026-01-01T10:00:00.000Z"),
      },
    ]);

    userCouponMock.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "race-existing" });

    userCouponMock.create.mockResolvedValueOnce({
      id: "c-30",
      code: "TORNA-111111",
      expiresAt: new Date("2026-06-22T10:00:00.000Z"),
    });

    const res = await runReEngagementCoupons(now);

    expect(res.evaluatedTemplates).toBe(2);
    expect(res.issuedCount).toBe(1);
    expect(res.skippedCooldownOrExisting).toBe(1);
    expect(res.issued.map((i) => i.templateId)).toEqual(["tpl-30"]);
  });

  it("riprova in caso di collisione P2002 sul codice coupon e propaga altri errori", async () => {
    couponTemplateMock.findMany.mockResolvedValue([
      {
        id: "tpl-1",
        title: "Torna presto",
        source: "RE_ENGAGEMENT",
        isActive: true,
        inactiveDays: 7,
        cooldownDays: 0,
        validityDays: 7,
        discountAmount: 3,
        minOrderAmount: 15,
      },
    ]);

    userMock.findMany.mockResolvedValue([
      {
        id: "u-1",
        email: "test@example.it",
        lastOrderAt: new Date("2026-05-01T10:00:00.000Z"),
        createdAt: new Date("2026-05-01T10:00:00.000Z"),
      },
    ]);

    userCouponMock.findFirst.mockResolvedValue(null);
    userCouponMock.create
      .mockRejectedValueOnce({ code: "P2002" })
      .mockResolvedValueOnce({
        id: "c-ok",
        code: "TORNA-123456",
        expiresAt: new Date("2026-06-22T10:00:00.000Z"),
      });

    const res = await runReEngagementCoupons(now);

    expect(userCouponMock.create).toHaveBeenCalledTimes(2);
    expect(res.issuedCount).toBe(1);
    expect(res.issued[0].code).toBe("TORNA-123456");

    userCouponMock.findFirst.mockResolvedValue(null);
    userCouponMock.create.mockRejectedValueOnce(new Error("DB connection lost"));
    await expect(runReEngagementCoupons(now)).rejects.toThrow("DB connection lost");
  });

  it("broadcastPromoCoupon valida il template, assegna solo ai non assegnati e gestisce doubleCheck nella transazione", async () => {
    couponTemplateMock.findUnique.mockResolvedValueOnce(null);
    await expect(broadcastPromoCoupon("missing", now)).rejects.toThrow(
      "Modello coupon non trovato"
    );

    couponTemplateMock.findUnique.mockResolvedValueOnce({
      id: "tpl-re",
      title: "Re",
      source: "RE_ENGAGEMENT",
      isActive: true,
    });
    await expect(broadcastPromoCoupon("tpl-re", now)).rejects.toThrow(
      "Il modello selezionato non è di tipo PROMO"
    );

    couponTemplateMock.findUnique.mockResolvedValueOnce({
      id: "tpl-off",
      title: "Off",
      source: "PROMO",
      isActive: false,
    });
    await expect(broadcastPromoCoupon("tpl-off", now)).rejects.toThrow(
      "Il modello coupon PROMO non è attivo"
    );

    couponTemplateMock.findUnique.mockResolvedValueOnce({
      id: "tpl-promo",
      title: "Estate 2026",
      source: "PROMO",
      isActive: true,
      validityDays: 10,
      discountAmount: 10,
      minOrderAmount: 25,
    });

    userMock.findMany.mockResolvedValue([
      { id: "c1" },
      { id: "c2" },
      { id: "c3" },
    ]);

    userCouponMock.findMany.mockResolvedValue([{ userId: "c1" }]);
    userCouponMock.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "already-in-tx" });

    userCouponMock.create.mockResolvedValueOnce({
      id: "new-promo",
      code: "PROMO-999AAA",
      expiresAt: new Date("2026-06-25T10:00:00.000Z"),
    });

    const res = await broadcastPromoCoupon("tpl-promo", now);

    expect(res).toEqual({
      templateId: "tpl-promo",
      templateTitle: "Estate 2026",
      totalClients: 3,
      issuedCount: 1,
      skippedAlreadyAssigned: 2,
    });
  });
});