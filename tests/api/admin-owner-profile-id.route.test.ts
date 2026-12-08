//tests/api/owner-profile-id.route.test

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    requireApiRole: vi.fn(),
    findUnique: vi.fn(),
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
      findUnique: mocks.findUnique,
      update: mocks.update,
      delete: mocks.delete,
    },
  },
}));

import { GET, PATCH, DELETE } from "../../src/app/api/admin/owner-profile/[id]/route";

function makeReq(method: string, body?: unknown, id = "prof-1") {
  return new NextRequest(`http://localhost:3000/api/admin/owner-profile/${id}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  });
}

describe("API /api/admin/owner-profile/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  it("blocca richieste non autorizzate su GET, PATCH e DELETE", async () => {
    mocks.requireApiRole.mockResolvedValue({
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    const ctx = { params: Promise.resolve({ id: "prof-1" }) };

    expect((await GET(makeReq("GET"), ctx)).status).toBe(403);
    expect((await PATCH(makeReq("PATCH", { firstName: "Luca" }), ctx)).status).toBe(403);
    expect((await DELETE(makeReq("DELETE"), ctx)).status).toBe(403);
  });

  it("GET restituisce 400 per ID vuoto o troppo lungo, 404 se non trovato e 200 con il profilo", async () => {
    const emptyCtx = { params: Promise.resolve({ id: "   " }) };
    expect((await GET(makeReq("GET"), emptyCtx)).status).toBe(400);

    const tooLongId = "a".repeat(129);
    const longCtx = { params: Promise.resolve({ id: tooLongId }) };
    expect((await GET(makeReq("GET", undefined, tooLongId), longCtx)).status).toBe(400);

    const validCtx = { params: Promise.resolve({ id: "prof-1" }) };
    mocks.findUnique.mockResolvedValueOnce(null);
    expect((await GET(makeReq("GET"), validCtx)).status).toBe(404);

    const sampleProfile = {
      id: "prof-1",
      firstName: "Mario",
      lastName: "Rossi",
      businessName: "Pizzeria Bella",
    };
    mocks.findUnique.mockResolvedValueOnce(sampleProfile);

    const res = await GET(makeReq("GET"), validCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, profile: sampleProfile });
  });

  it("PATCH valida ID, payload, JSON e 404, e aggiorna normalizzando le stringhe vuote a null", async () => {
    const tooLongId = "b".repeat(129);
    expect(
      (
        await PATCH(
          makeReq("PATCH", { firstName: "Luca" }, tooLongId),
          { params: Promise.resolve({ id: tooLongId }) }
        )
      ).status
    ).toBe(400);

    const ctx = { params: Promise.resolve({ id: "prof-1" }) };

    // JSON non valido
    const badJsonRes = await PATCH(makeReq("PATCH", "{invalid"), ctx);
    expect(badJsonRes.status).toBe(400);

    // Payload vuoto
    const emptyPatchRes = await PATCH(makeReq("PATCH", {}), ctx);
    expect(emptyPatchRes.status).toBe(400);

    // Email non valida
    const badEmailRes = await PATCH(makeReq("PATCH", { email: "non-email" }), ctx);
    expect(badEmailRes.status).toBe(400);

    // Profilo non trovato
    mocks.findUnique.mockResolvedValueOnce(null);
    const notFoundRes = await PATCH(makeReq("PATCH", { firstName: "Luca" }), ctx);
    expect(notFoundRes.status).toBe(404);

    // Aggiornamento valido con stringa vuota -> null
    mocks.findUnique.mockResolvedValueOnce({ id: "prof-1" });
    mocks.update.mockResolvedValueOnce({
      id: "prof-1",
      firstName: "Luca",
      email: null,
      pec: null,
    });

    const okRes = await PATCH(
      makeReq("PATCH", { firstName: "  Luca  ", email: "  ", pec: "" }),
      ctx
    );
    expect(okRes.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "prof-1" },
      data: { firstName: "Luca", email: null, pec: null },
    });
  });

  it("PATCH mappa correttamente gli errori Prisma P2025 (404) e P2003 (409)", async () => {
    const ctx = { params: Promise.resolve({ id: "prof-1" }) };

    mocks.findUnique.mockResolvedValueOnce({ id: "prof-1" });
    mocks.update.mockRejectedValueOnce({ code: "P2025" });
    const p2025Res = await PATCH(makeReq("PATCH", { firstName: "Luca" }), ctx);
    expect(p2025Res.status).toBe(404);

    mocks.findUnique.mockResolvedValueOnce({ id: "prof-1" });
    mocks.update.mockRejectedValueOnce({ code: "P2003" });
    const p2003Res = await PATCH(makeReq("PATCH", { firstName: "Luca" }), ctx);
    expect(p2003Res.status).toBe(409);
  });

  it("DELETE gestisce ID non valido, 404, errori Prisma P2025/P2003 ed elimina se presente", async () => {
    const tooLongId = "c".repeat(129);
    expect(
      (
        await DELETE(makeReq("DELETE", undefined, tooLongId), {
          params: Promise.resolve({ id: tooLongId }),
        })
      ).status
    ).toBe(400);

    const ctx = { params: Promise.resolve({ id: "prof-1" }) };

    mocks.findUnique.mockResolvedValueOnce(null);
    expect((await DELETE(makeReq("DELETE"), ctx)).status).toBe(404);

    mocks.findUnique.mockResolvedValueOnce({ id: "prof-1" });
    mocks.delete.mockRejectedValueOnce({ code: "P2025" });
    expect((await DELETE(makeReq("DELETE"), ctx)).status).toBe(404);

    mocks.findUnique.mockResolvedValueOnce({ id: "prof-1" });
    mocks.delete.mockRejectedValueOnce({ code: "P2003" });
    expect((await DELETE(makeReq("DELETE"), ctx)).status).toBe(409);

    mocks.findUnique.mockResolvedValueOnce({ id: "prof-1" });
    mocks.delete.mockResolvedValueOnce({ id: "prof-1" });

    const res = await DELETE(makeReq("DELETE"), ctx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, deletedId: "prof-1" });
    expect(mocks.delete).toHaveBeenCalledWith({ where: { id: "prof-1" } });
  });
});