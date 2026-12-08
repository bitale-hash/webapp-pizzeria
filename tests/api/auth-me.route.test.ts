//tests/api/auth-me.route.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    getSessionUserId: vi.fn(),
    findUnique: vi.fn(),
  };
});

vi.mock("../../src/lib/auth", () => ({
  SESSION_COOKIE_NAME: "pizzeria_session",
  getSessionUserId: mocks.getSessionUserId,
}));

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.findUnique,
    },
  },
}));

import { GET } from "../../src/app/api/auth/me/route";
import {
  POST as LOGOUT_POST,
  resetRevokedSessionsStore,
} from "../../src/app/api/auth/logout/route";

function makeMeReq(cookieValue?: string) {
  return new Request("http://localhost:3000/api/auth/me", {
    method: "GET",
    headers: cookieValue ? { cookie: `pizzeria_session=${cookieValue}` } : {},
  });
}

describe("API /api/auth/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRevokedSessionsStore();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("SESSION_COOKIE_DOMAIN", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("restituisce user: null con Cache-Control: no-store quando non c'è sessione (anche senza request)", async () => {
    mocks.getSessionUserId.mockResolvedValueOnce(null);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ success: true, user: null });
  });

  it("restituisce i dati dell'utente autenticato senza passwordHash e tollera cookie malformati", async () => {
    const activeUser = {
      id: "u-cameriere-1",
      name: "Marco Neri",
      email: "marco@pizzeria.it",
      role: "cameriere",
      phone: "+393335556677",
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    };

    mocks.getSessionUserId.mockResolvedValueOnce("u-cameriere-1");
    mocks.findUnique.mockResolvedValueOnce(activeUser);

    const res = await GET(makeMeReq("%E0%A4%A-malformed-token"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const data = await res.json();
    expect(data).toEqual({ success: true, user: activeUser });
    expect(data.user.passwordHash).toBeUndefined();
  });

  it("pulisce il cookie (anche con domain in produzione) se l'utente non esiste più sul DB", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_COOKIE_DOMAIN", ".pizzeriadamario.it");

    mocks.getSessionUserId.mockResolvedValueOnce("u-deleted");
    mocks.findUnique.mockResolvedValueOnce(null);

    const deletedRes = await GET(makeMeReq("orphan-token"));
    expect(deletedRes.status).toBe(200);
    expect(await deletedRes.json()).toEqual({ success: true, user: null });

    const cookie = deletedRes.cookies.get("pizzeria_session");
    expect(cookie?.maxAge).toBe(0);
    expect(cookie?.secure).toBe(true);
    expect(cookie?.domain).toBe(".pizzeriadamario.it");
  });

  it("pulisce il cookie e restituisce user: null se l'account è disattivato (isActive: false o blockedAt)", async () => {
    mocks.getSessionUserId.mockResolvedValueOnce("u-inactive");
    mocks.findUnique.mockResolvedValueOnce({
      id: "u-inactive",
      name: "Ex Corriere",
      email: "excorriere@pizzeria.it",
      role: "corriere",
      phone: null,
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
      isActive: false,
    });

    const inactiveRes = await GET(makeMeReq("inactive-token"));
    expect(inactiveRes.status).toBe(200);
    expect(await inactiveRes.json()).toEqual({ success: true, user: null });
    expect(inactiveRes.cookies.get("pizzeria_session")?.maxAge).toBe(0);

    mocks.getSessionUserId.mockResolvedValueOnce("u-blocked");
    mocks.findUnique.mockResolvedValueOnce({
      id: "u-blocked",
      name: "Utente Sospeso",
      email: "sospeso@pizzeria.it",
      role: "cliente",
      phone: null,
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
      blockedAt: "2026-12-03T10:00:00.000Z",
    });

    const blockedRes = await GET(makeMeReq("blocked-token"));
    expect(blockedRes.status).toBe(200);
    expect(await blockedRes.json()).toEqual({ success: true, user: null });
    expect(blockedRes.cookies.get("pizzeria_session")?.maxAge).toBe(0);
  });

  it("restituisce user: null e pulisce il cookie se il token è stato revocato tramite logout", async () => {
    await LOGOUT_POST(
      new Request("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: { cookie: "pizzeria_session=revoked-token" },
      })
    );

    const res = await GET(makeMeReq("revoked-token"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, user: null });
    expect(res.cookies.get("pizzeria_session")?.maxAge).toBe(0);
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("gestisce errori 500 in modo sicuro", async () => {
    mocks.getSessionUserId.mockRejectedValueOnce(new Error("Session store failure"));

    const res = await GET(makeMeReq());
    expect(res.status).toBe(500);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      success: false,
      error: "Errore nel recupero della sessione",
      user: null,
    });
  });
});