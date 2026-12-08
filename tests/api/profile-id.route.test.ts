//tests/api/profile-id.route.test
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    findUniqueUser: vi.fn(),
    findFirstUser: vi.fn(),
    updateUser: vi.fn(),
    getSessionUserId: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.findUniqueUser,
      findFirst: mocks.findFirstUser,
      update: mocks.updateUser,
    },
  },
}));

vi.mock("../../src/lib/auth", () => ({
  getSessionUserId: mocks.getSessionUserId,
  requireApiRole: mocks.requireApiRole,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, PATCH } from "../../src/app/api/profile/[id]/route";

function makePatchReq(body?: unknown) {
  return new Request("http://localhost:3000/api/profile/usr-1", {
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

function makeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("API /api/profile/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.getSessionUserId.mockResolvedValue("usr-1");
    mocks.findFirstUser.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocca utenti non autenticati (401) o non proprietari/non admin (403)", async () => {
    mocks.getSessionUserId.mockResolvedValueOnce(null);
    expect(
      (
        await GET(
          new Request("http://localhost/api/profile/usr-1"),
          makeContext("usr-1")
        )
      ).status
    ).toBe(401);

    mocks.getSessionUserId.mockResolvedValueOnce("usr-2");
    mocks.findUniqueUser.mockResolvedValueOnce({ role: "cliente" });
    expect(
      (
        await GET(
          new Request("http://localhost/api/profile/usr-2"),
          makeContext("usr-1")
        )
      ).status
    ).toBe(403);

    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: "Accesso negato" },
        { status: 403 }
      ),
    });
    expect(
      (await PATCH(makePatchReq({ name: "Mario" }), makeContext("usr-1"))).status
    ).toBe(403);
  });

  it("GET restituisce profilo e coupon serializzati con Cache-Control: no-store e gestisce 404", async () => {
    mocks.findUniqueUser.mockResolvedValueOnce({
      id: "usr-1",
      name: "Mario Rossi",
      email: "mario@example.com",
      role: "cliente",
      phone: "+393331234567",
      points: 120,
      lastOrderAt: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      coupons: [
        {
          id: "c-1",
          code: "WELCOME5",
          discountAmount: "5.00",
          minOrderAmount: "15.00",
          couponTemplate: {
            id: "t-1",
            title: "Benvenuto",
            description: "5 euro di sconto",
            source: "welcome",
          },
        },
      ],
    });

    const res = await GET(
      new Request("http://localhost/api/profile/usr-1"),
      makeContext("usr-1")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const json = await res.json();
    expect(json.data.coupons[0].discountAmount).toBe(5);
    expect(json.data.coupons[0].minOrderAmount).toBe(15);

    mocks.getSessionUserId.mockResolvedValueOnce("admin-1");
    mocks.findUniqueUser
      .mockResolvedValueOnce({ role: "admin" })
      .mockResolvedValueOnce(null);
    expect(
      (
        await GET(
          new Request("http://localhost/api/profile/missing"),
          makeContext("missing")
        )
      ).status
    ).toBe(404);
  });

  it("PATCH rifiuta ID/array/body vuoto (400), rileva email duplicata (409) e aggiorna il profilo", async () => {
    expect(
      (await PATCH(makePatchReq({ name: "Mario" }), makeContext("../bad"))).status
    ).toBe(400);
    expect(
      (await PATCH(makePatchReq(["Mario"]), makeContext("usr-1"))).status
    ).toBe(400);
    expect((await PATCH(makePatchReq({}), makeContext("usr-1"))).status).toBe(
      400
    );

    mocks.findFirstUser.mockResolvedValueOnce({ id: "usr-99" });
    const dupRes = await PATCH(
      makePatchReq({ email: "preso@example.com" }),
      makeContext("usr-1")
    );
    expect(dupRes.status).toBe(409);
    expect((await dupRes.json()).field).toBe("email");

    mocks.findFirstUser.mockResolvedValueOnce(null);
    mocks.updateUser.mockResolvedValueOnce({
      id: "usr-1",
      name: "Mario Bianchi",
      email: "mario.bianchi@example.com",
      role: "cliente",
      phone: null,
      points: 120,
      lastOrderAt: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const okRes = await PATCH(
      makePatchReq({
        name: "Mario Bianchi",
        email: "Mario.Bianchi@Example.com",
      }),
      makeContext("usr-1")
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    expect((await okRes.json()).data.name).toBe("Mario Bianchi");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/profilo");
  });
});