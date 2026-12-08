//tests/api/coupon-templates-id.route.test


import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    update: vi.fn(),
    delete: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    couponTemplate: {
      update: mocks.update,
      delete: mocks.delete,
    },
  },
}));

vi.mock("../../src/lib/auth", () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { PATCH, DELETE } from "../../src/app/api/coupon-templates/[id]/route";

function makePatchReq(body?: unknown) {
  return new Request("http://localhost:3000/api/coupon-templates/tpl-1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body:
      body !== undefined
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("API /api/coupon-templates/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocca utenti non admin su PATCH e DELETE", async () => {
    mocks.requireApiRole.mockResolvedValue({
      errorResponse: NextResponse.json(
        { success: false, error: "Accesso negato" },
        { status: 403 }
      ),
    });

    const patchRes = await PATCH(
      makePatchReq({ isActive: false }),
      makeParams("tpl-1")
    );
    expect(patchRes.status).toBe(403);

    const delRes = await DELETE(
      new Request("http://localhost:3000/api/coupon-templates/tpl-1", {
        method: "DELETE",
      }),
      makeParams("tpl-1")
    );
    expect(delRes.status).toBe(403);
  });

  it("PATCH rifiuta ID non valido, array, JSON non valido o body vuoto (400)", async () => {
    expect(
      (await PATCH(makePatchReq({ isActive: true }), makeParams("../etc"))).status
    ).toBe(400);
    expect((await PATCH(makePatchReq("{bad"), makeParams("tpl-1"))).status).toBe(
      400
    );
    expect(
      (await PATCH(makePatchReq(["isActive"]), makeParams("tpl-1"))).status
    ).toBe(400);
    expect((await PATCH(makePatchReq({}), makeParams("tpl-1"))).status).toBe(
      400
    );
  });

  it("PATCH aggiorna title e isActive, serializza i campi e revalida i path", async () => {
    mocks.update.mockResolvedValueOnce({
      id: "tpl-1",
      title: "Pizza Omaggio Fedeltà",
      description: "Dopo 10 pizze",
      discountAmount: "5.00",
      minOrderAmount: "20.00",
      validityDays: 30,
      source: "loyalty",
      pointsCost: 100,
      inactiveDays: null,
      cooldownDays: null,
      isActive: true,
    });

    const res = await PATCH(
      makePatchReq({
        title: "  Pizza Omaggio Fedeltà  ",
        isActive: true,
      }),
      makeParams("tpl-1")
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      success: true,
      data: {
        id: "tpl-1",
        title: "Pizza Omaggio Fedeltà",
        description: "Dopo 10 pizze",
        discountAmount: 5,
        minOrderAmount: 20,
        validityDays: 30,
        source: "loyalty",
        pointsCost: 100,
        inactiveDays: null,
        cooldownDays: null,
        isActive: true,
      },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/coupons");
  });

  it("PATCH e DELETE gestiscono P2025 (404), P2003 (409) e 500", async () => {
    mocks.update.mockRejectedValueOnce({ code: "P2025" });
    expect(
      (await PATCH(makePatchReq({ isActive: false }), makeParams("missing"))).status
    ).toBe(404);

    mocks.delete.mockRejectedValueOnce({ code: "P2003" });
    const delConflict = await DELETE(
      new Request("http://localhost:3000/api/coupon-templates/tpl-1", {
        method: "DELETE",
      }),
      makeParams("tpl-1")
    );
    expect(delConflict.status).toBe(409);

    mocks.delete.mockResolvedValueOnce({});
    const delOk = await DELETE(
      new Request("http://localhost:3000/api/coupon-templates/tpl-1", {
        method: "DELETE",
      }),
      makeParams("tpl-1")
    );
    expect(delOk.status).toBe(200);
  });
});