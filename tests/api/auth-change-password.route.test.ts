//tests/api/auth-change-password.route.test


// tests/api/auth-change-password.route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    requireApiRole: vi.fn(),
    hashPassword: vi.fn(),
    verifyPassword: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  };
});

vi.mock("../../src/lib/auth", () => ({
  requireApiRole: mocks.requireApiRole,
  hashPassword: mocks.hashPassword,
  verifyPassword: mocks.verifyPassword,
}));

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.findUnique,
      update: mocks.update,
    },
  },
}));

import { POST } from "../../src/app/api/auth/change-password/route";

function makeReq(body?: unknown) {
  return new NextRequest("http://localhost:3000/api/auth/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body:
      body !== undefined
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe("API /api/auth/change-password", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({
      errorResponse: null,
      user: { id: "user-1", role: "cliente" },
    });
    mocks.verifyPassword.mockReturnValue(true);
    mocks.hashPassword.mockReturnValue("new-hashed-pw");
  });

  it("gestisce errori di autorizzazione (403) e sessione senza user.id (401)", async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });
    expect((await POST(makeReq({}))).status).toBe(403);

    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: null,
      user: null,
    });
    expect((await POST(makeReq({}))).status).toBe(401);
  });

  it("valida JSON, tipo oggetto, lunghezza password, conferma e password uguale alla precedente", async () => {
    expect((await POST(makeReq("{invalid"))).status).toBe(400);
    expect((await POST(makeReq(["array"]))).status).toBe(400);

    const shortRes = await POST(
      makeReq({
        currentPassword: "oldPassword123",
        newPassword: "123",
        confirmPassword: "123",
      })
    );
    expect(shortRes.status).toBe(400);

    const mismatchRes = await POST(
      makeReq({
        currentPassword: "oldPassword123",
        newPassword: "newPassword123",
        confirmPassword: "otherPassword123",
      })
    );
    expect(mismatchRes.status).toBe(400);

    const sameRes = await POST(
      makeReq({
        currentPassword: "samePassword123",
        newPassword: "samePassword123",
        confirmPassword: "samePassword123",
      })
    );
    expect(sameRes.status).toBe(400);
  });

  it("gestisce utente inesistente (404), account senza password locale (400) e password attuale errata (400)", async () => {
    const validPayload = {
      currentPassword: "oldPassword123",
      newPassword: "newPassword123",
      confirmPassword: "newPassword123",
    };

    mocks.findUnique.mockResolvedValueOnce(null);
    expect((await POST(makeReq(validPayload))).status).toBe(404);

    mocks.findUnique.mockResolvedValueOnce({ id: "user-1", passwordHash: null });
    expect((await POST(makeReq(validPayload))).status).toBe(400);

    mocks.findUnique.mockResolvedValueOnce({
      id: "user-1",
      passwordHash: "stored-hash",
    });
    mocks.verifyPassword.mockReturnValueOnce(false);
    expect((await POST(makeReq(validPayload))).status).toBe(400);
  });

  it("aggiorna passwordHash con successo (200) e gestisce P2025 (404)", async () => {
    const validPayload = {
      currentPassword: "oldPassword123",
      newPassword: "newPassword123",
      confirmPassword: "newPassword123",
    };

    mocks.findUnique.mockResolvedValueOnce({
      id: "user-1",
      passwordHash: "stored-hash",
    });
    mocks.update.mockResolvedValueOnce({ id: "user-1" });

    const okRes = await POST(makeReq(validPayload));
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({
      success: true,
      message: "Password aggiornata con successo.",
    });
    expect(mocks.verifyPassword).toHaveBeenCalledWith("oldPassword123", "stored-hash");
    expect(mocks.hashPassword).toHaveBeenCalledWith("newPassword123");
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { passwordHash: "new-hashed-pw" },
    });

    mocks.findUnique.mockResolvedValueOnce({
      id: "user-1",
      passwordHash: "stored-hash",
    });
    mocks.update.mockRejectedValueOnce({ code: "P2025" });
    expect((await POST(makeReq(validPayload))).status).toBe(404);
  });
});