// tests/api/admin-staff.route.test
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    requireApiRole: vi.fn(),
    hashPassword: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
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
      findMany: mocks.findMany,
      findUnique: mocks.findUnique,
      findFirst: mocks.findFirst,
      create: mocks.create,
    },
  },
}));

import { GET, POST } from "../../src/app/api/admin/staff/route";

function makeReq(method: string, body?: unknown) {
  return new NextRequest("http://localhost:3000/api/admin/staff", {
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

describe("API /api/admin/staff", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.hashPassword.mockReturnValue("hashed-pw");
  });

  it("blocca richieste non autorizzate su GET e POST", async () => {
    mocks.requireApiRole.mockResolvedValue({
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    expect((await GET()).status).toBe(403);
    expect(
      (
        await POST(
          makeReq("POST", {
            name: "Mario",
            email: "mario@pizzeria.it",
            password: "password123",
            role: "pizzaiolo",
          })
        )
      ).status
    ).toBe(403);
  });

  it("GET restituisce la lista dello staff ordinata e gestisce errori 500", async () => {
    const list = [
      {
        id: "s-1",
        name: "Mario Rossi",
        email: "mario@pizzeria.it",
        role: "pizzaiolo",
        phone: "+393331234567",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];
    mocks.findMany.mockResolvedValueOnce(list);

    const okRes = await GET();
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ success: true, staff: list });

    mocks.findMany.mockRejectedValueOnce(new Error("DB down"));
    const errRes = await GET();
    expect(errRes.status).toBe(500);
  });

  it("POST valida payload, JSON e campi obbligatori", async () => {
    expect((await POST(makeReq("POST", "{bad"))).status).toBe(400);
    expect((await POST(makeReq("POST", ["array"]))).status).toBe(400);
    expect((await POST(makeReq("POST", { name: "Mario" }))).status).toBe(400);
    expect(
      (
        await POST(
          makeReq("POST", {
            name: "Mario",
            email: "non-valida",
            password: "password123",
            role: "pizzaiolo",
          })
        )
      ).status
    ).toBe(400);
    expect(
      (
        await POST(
          makeReq("POST", {
            name: "Mario",
            email: "mario@pizzeria.it",
            password: "123",
            role: "pizzaiolo",
          })
        )
      ).status
    ).toBe(400);
    expect(
      (
        await POST(
          makeReq("POST", {
            name: "Mario",
            email: "mario@pizzeria.it",
            password: "password123",
            role: "cliente",
          })
        )
      ).status
    ).toBe(400);
  });

  it("POST intercetta duplicati su email e telefono (409) e crea il membro normalizzando i dati (201)", async () => {
    mocks.findUnique.mockResolvedValueOnce({ id: "existing-1" });
    const dupEmail = await POST(
      makeReq("POST", {
        name: "Mario",
        email: "mario@pizzeria.it",
        password: "password123",
        role: "pizzaiolo",
      })
    );
    expect(dupEmail.status).toBe(409);
    expect(await dupEmail.json()).toMatchObject({ field: "email" });

    mocks.findUnique.mockResolvedValueOnce(null);
    mocks.findFirst.mockResolvedValueOnce({ id: "existing-2" });
    const dupPhone = await POST(
      makeReq("POST", {
        name: "Mario",
        email: "mario@pizzeria.it",
        password: "password123",
        phone: "+39 333 123 4567",
        role: "pizzaiolo",
      })
    );
    expect(dupPhone.status).toBe(409);
    expect(await dupPhone.json()).toMatchObject({ field: "phone" });

    mocks.findUnique.mockResolvedValueOnce(null);
    mocks.findFirst.mockResolvedValueOnce(null);

    const createdMember = {
      id: "s-2",
      name: "Anna Bianchi",
      email: "anna@pizzeria.it",
      role: "cameriere",
      phone: "+393339876543",
      createdAt: "2026-01-02T00:00:00.000Z",
    };
    mocks.create.mockResolvedValueOnce(createdMember);

    const createRes = await POST(
      makeReq("POST", {
        name: "  Anna Bianchi  ",
        email: "  ANNA@PIZZERIA.IT ",
        password: "password123",
        phone: " +39 333-987-6543 ",
        role: "cameriere",
      })
    );

    expect(createRes.status).toBe(201);
    expect(await createRes.json()).toEqual({ success: true, member: createdMember });
    expect(mocks.hashPassword).toHaveBeenCalledWith("password123");
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        name: "Anna Bianchi",
        email: "anna@pizzeria.it",
        passwordHash: "hashed-pw",
        role: "cameriere",
        phone: "+393339876543",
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

  it("POST mappa errori Prisma P2002 e P2003 su 409", async () => {
    mocks.findUnique.mockResolvedValueOnce(null);
    mocks.findFirst.mockResolvedValueOnce(null);
    mocks.create.mockRejectedValueOnce({
      code: "P2002",
      meta: { target: "User_phone_key" },
    });

    const p2002Phone = await POST(
      makeReq("POST", {
        name: "Mario",
        email: "mario@pizzeria.it",
        password: "password123",
        phone: "+393331234567",
        role: "pizzaiolo",
      })
    );
    expect(p2002Phone.status).toBe(409);
    expect(await p2002Phone.json()).toMatchObject({ field: "phone" });

    mocks.findUnique.mockResolvedValueOnce(null);
    mocks.create.mockRejectedValueOnce({ code: "P2003" });

    const p2003Res = await POST(
      makeReq("POST", {
        name: "Mario",
        email: "mario@pizzeria.it",
        password: "password123",
        role: "pizzaiolo",
      })
    );
    expect(p2003Res.status).toBe(409);
  });
});