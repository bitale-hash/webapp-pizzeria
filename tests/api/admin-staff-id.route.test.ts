//tests/api/admin-staff-id.route.test 
 
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    requireApiRole: vi.fn(),
    hashPassword: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
});

vi.mock("../../src/lib/auth", () => ({
  requireApiRole: mocks.requireApiRole,
  hashPassword: mocks.hashPassword,
  STAFF_ROLES: ["admin", "gestore", "cameriere", "pizzaiolo"],
}));

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: mocks.findFirst,
      update: mocks.update,
      delete: mocks.delete,
    },
  },
}));

import { PATCH, DELETE } from "../../src/app/api/admin/staff/[id]/route";

function makeReq(method: string, body?: unknown, id = "staff-1") {
  return new NextRequest(`http://localhost:3000/api/admin/staff/${id}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body:
      body !== undefined
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe("API /api/admin/staff/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.hashPassword.mockReturnValue("hashed-secret");
  });

  it("blocca richieste non autorizzate su PATCH e DELETE", async () => {
    mocks.requireApiRole.mockResolvedValue({
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    const ctx = { params: Promise.resolve({ id: "staff-1" }) };
    expect((await PATCH(makeReq("PATCH", { name: "Mario" }), ctx)).status).toBe(403);
    expect((await DELETE(makeReq("DELETE"), ctx)).status).toBe(403);
  });

  it("PATCH valida ID (vuoto o troppo lungo), JSON, campi e payload vuoto", async () => {
    const emptyCtx = { params: Promise.resolve({ id: "   " }) };
    expect((await PATCH(makeReq("PATCH", { name: "Mario" }, "   "), emptyCtx)).status).toBe(400);

    const tooLongId = "x".repeat(129);
    expect(
      (
        await PATCH(makeReq("PATCH", { name: "Mario" }, tooLongId), {
          params: Promise.resolve({ id: tooLongId }),
        })
      ).status
    ).toBe(400);

    const ctx = { params: Promise.resolve({ id: "staff-1" }) };

    expect((await PATCH(makeReq("PATCH", "{invalid"), ctx)).status).toBe(400);
    expect((await PATCH(makeReq("PATCH", {}), ctx)).status).toBe(400);
    expect((await PATCH(makeReq("PATCH", { email: "no-email" }), ctx)).status).toBe(400);
    expect((await PATCH(makeReq("PATCH", { role: "cliente" }), ctx)).status).toBe(400);
    expect((await PATCH(makeReq("PATCH", { password: "123" }), ctx)).status).toBe(400);
  });

  it("PATCH rileva conflitti su email e telefono (409) e aggiorna normalizzando i dati", async () => {
    const ctx = { params: Promise.resolve({ id: "staff-1" }) };

    mocks.findFirst.mockResolvedValueOnce({ id: "staff-2" });
    const emailConflict = await PATCH(
      makeReq("PATCH", { email: "duplicata@pizzeria.it" }),
      ctx
    );
    expect(emailConflict.status).toBe(409);
    expect(await emailConflict.json()).toMatchObject({
      success: false,
      field: "email",
    });

    mocks.findFirst.mockResolvedValueOnce({ id: "staff-3" });
    const phoneConflict = await PATCH(
      makeReq("PATCH", { phone: "+39 333 111 2222" }),
      ctx
    );
    expect(phoneConflict.status).toBe(409);
    expect(await phoneConflict.json()).toMatchObject({
      success: false,
      field: "phone",
    });

    mocks.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);

    const updatedMember = {
      id: "staff-1",
      name: "Luigi Verdi",
      email: "luigi@pizzeria.it",
      role: "cameriere",
      phone: "+393331112222",
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    mocks.update.mockResolvedValueOnce(updatedMember);

    const okRes = await PATCH(
      makeReq("PATCH", {
        name: "  Luigi Verdi  ",
        email: "  LUIGI@PIZZERIA.IT ",
        phone: " +39 333-111-2222 ",
        role: "cameriere",
        password: "password123",
      }),
      ctx
    );

    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ success: true, member: updatedMember });
    expect(mocks.hashPassword).toHaveBeenCalledWith("password123");
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "staff-1" },
      data: {
        name: "Luigi Verdi",
        email: "luigi@pizzeria.it",
        phone: "+393331112222",
        role: "cameriere",
        passwordHash: "hashed-secret",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
      },
    });
  });

  it("PATCH e DELETE mappano correttamente P2025 (404), P2002/P2003 (409) e completano l'eliminazione", async () => {
    const ctx = { params: Promise.resolve({ id: "staff-1" }) };

    mocks.update.mockRejectedValueOnce({ code: "P2025" });
    expect((await PATCH(makeReq("PATCH", { name: "Test" }), ctx)).status).toBe(404);

    mocks.update.mockRejectedValueOnce({
      code: "P2002",
      meta: { target: "User_phone_key" },
    });
    const p2002Phone = await PATCH(makeReq("PATCH", { name: "Test" }), ctx);
    expect(p2002Phone.status).toBe(409);
    expect(await p2002Phone.json()).toMatchObject({ field: "phone" });

    mocks.delete.mockRejectedValueOnce({ code: "P2025" });
    expect((await DELETE(makeReq("DELETE"), ctx)).status).toBe(404);

    mocks.delete.mockRejectedValueOnce({ code: "P2003" });
    expect((await DELETE(makeReq("DELETE"), ctx)).status).toBe(409);

    mocks.delete.mockResolvedValueOnce({ id: "staff-1" });
    const delRes = await DELETE(makeReq("DELETE"), ctx);
    expect(delRes.status).toBe(200);
    expect(await delRes.json()).toEqual({ success: true });
  });
});