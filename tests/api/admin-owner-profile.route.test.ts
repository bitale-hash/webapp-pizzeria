//tests/api/owner-profile.route.test
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    requireApiRole: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
});

vi.mock("../../src/lib/auth", () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    ownerProfile: {
      findFirst: mocks.findFirst,
      create: mocks.create,
      update: mocks.update,
      delete: mocks.delete,
    },
  },
}));

import { GET, POST, PATCH, DELETE } from "../../src/app/api/admin/owner-profile/route";

function makeReq(method: string, body?: unknown) {
  return new NextRequest("http://localhost:3000/api/admin/owner-profile", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  });
}

describe("API /api/admin/owner-profile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  it("blocca richieste non autorizzate su GET, POST, PATCH e DELETE", async () => {
    mocks.requireApiRole.mockResolvedValue({
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    expect((await GET()).status).toBe(403);
    expect(
      (
        await POST(
          makeReq("POST", {
            firstName: "Mario",
            lastName: "Rossi",
            businessName: "Pizzeria Bella",
          })
        )
      ).status
    ).toBe(403);
    expect((await PATCH(makeReq("PATCH", { firstName: "Luca" }))).status).toBe(403);
    expect((await DELETE()).status).toBe(403);
  });

  it("GET restituisce null quando non ci sono profili o il profilo esistente", async () => {
    mocks.findFirst.mockResolvedValueOnce(null);
    const emptyRes = await GET();
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({ success: true, profile: null });

    const profile = { id: "p-1", firstName: "Mario", lastName: "Rossi", businessName: "Pizzeria" };
    mocks.findFirst.mockResolvedValueOnce(profile);
    const foundRes = await GET();
    expect(foundRes.status).toBe(200);
    expect(await foundRes.json()).toEqual({ success: true, profile });
  });

  it("POST valida campi, impedisce duplicati (409) e crea un nuovo profilo (201)", async () => {
    expect((await POST(makeReq("POST", "{bad"))).status).toBe(400);
    expect((await POST(makeReq("POST", { firstName: "Mario" }))).status).toBe(400);
    expect(
      (
        await POST(
          makeReq("POST", {
            firstName: "Mario",
            lastName: "Rossi",
            businessName: "Pizzeria Bella",
            email: "email-non-valida",
          })
        )
      ).status
    ).toBe(400);

    mocks.findFirst.mockResolvedValueOnce({ id: "p-1" });
    const conflictRes = await POST(
      makeReq("POST", {
        firstName: "Mario",
        lastName: "Rossi",
        businessName: "Pizzeria Bella",
      })
    );
    expect(conflictRes.status).toBe(409);

    mocks.findFirst.mockResolvedValueOnce(null);
    mocks.create.mockRejectedValueOnce({ code: "P2002" });
    const p2002Res = await POST(
      makeReq("POST", {
        firstName: "Mario",
        lastName: "Rossi",
        businessName: "Pizzeria Bella",
      })
    );
    expect(p2002Res.status).toBe(409);

    mocks.findFirst.mockResolvedValueOnce(null);
    const createdProfile = {
      id: "p-2",
      firstName: "Mario",
      lastName: "Rossi",
      businessName: "Pizzeria Bella",
      email: null,
      pec: null,
    };
    mocks.create.mockResolvedValueOnce(createdProfile);

    const createRes = await POST(
      makeReq("POST", {
        firstName: "  Mario  ",
        lastName: "  Rossi  ",
        businessName: "  Pizzeria Bella  ",
        email: "  ",
        pec: "",
      })
    );

    expect(createRes.status).toBe(201);
    expect(await createRes.json()).toEqual({ success: true, profile: createdProfile });
  });

  it("PATCH rifiuta payload vuoto, gestisce 404, errori Prisma P2025/P2003 e aggiorna se presente", async () => {
    expect((await PATCH(makeReq("PATCH", "{bad"))).status).toBe(400);
    expect((await PATCH(makeReq("PATCH", {}))).status).toBe(400);

    mocks.findFirst.mockResolvedValueOnce(null);
    expect((await PATCH(makeReq("PATCH", { firstName: "Luca" }))).status).toBe(404);

    mocks.findFirst.mockResolvedValueOnce({ id: "p-1" });
    mocks.update.mockRejectedValueOnce({ code: "P2025" });
    expect((await PATCH(makeReq("PATCH", { firstName: "Luca" }))).status).toBe(404);

    mocks.findFirst.mockResolvedValueOnce({ id: "p-1" });
    mocks.update.mockRejectedValueOnce({ code: "P2003" });
    expect((await PATCH(makeReq("PATCH", { firstName: "Luca" }))).status).toBe(409);

    mocks.findFirst.mockResolvedValueOnce({ id: "p-1" });
    mocks.update.mockResolvedValueOnce({ id: "p-1", firstName: "Luca", email: null });

    const patchRes = await PATCH(makeReq("PATCH", { firstName: "  Luca  ", email: "  " }));
    expect(patchRes.status).toBe(200);
    expect(await patchRes.json()).toEqual({
      success: true,
      profile: { id: "p-1", firstName: "Luca", email: null },
    });
  });

  it("DELETE gestisce 404, errori Prisma P2025/P2003 ed elimina il profilo esistente", async () => {
    mocks.findFirst.mockResolvedValueOnce(null);
    expect((await DELETE()).status).toBe(404);

    mocks.findFirst.mockResolvedValueOnce({ id: "p-1" });
    mocks.delete.mockRejectedValueOnce({ code: "P2025" });
    expect((await DELETE()).status).toBe(404);

    mocks.findFirst.mockResolvedValueOnce({ id: "p-1" });
    mocks.delete.mockRejectedValueOnce({ code: "P2003" });
    expect((await DELETE()).status).toBe(409);

    mocks.findFirst.mockResolvedValueOnce({ id: "p-1" });
    mocks.delete.mockResolvedValueOnce({ id: "p-1" });

    const delRes = await DELETE();
    expect(delRes.status).toBe(200);
    expect(await delRes.json()).toEqual({ success: true, deletedId: "p-1" });
  });
});