//tests/unit/auth.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    cookiesGet: vi.fn(),
    userFindUnique: vi.fn(),
  };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mocks.cookiesGet,
  })),
}));

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.userFindUnique,
    },
  },
}));

import {
  SESSION_COOKIE_NAME,
  STAFF_ROLES,
  ALL_ROLES,
  hashPassword,
  verifyPassword,
  signSessionUserId,
  verifySessionToken,
  getSessionUserId,
  getSessionUser,
  isDevAuthBypassEnabled,
  requireRole,
  requireApiRole,
} from "../../src/lib/auth";

describe("lib/auth - Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("AUTH_SECRET", "test-secret-key-molto-lunga-per-test-123456");
    vi.stubEnv("ALLOW_DEV_AUTH_BYPASS", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("espone correttamente SESSION_COOKIE_NAME, STAFF_ROLES e ALL_ROLES", () => {
    expect(SESSION_COOKIE_NAME).toBe("pizzeria_session");
    expect(STAFF_ROLES).toEqual(["pizzaiolo", "corriere", "cameriere", "gestore"]);
    expect(ALL_ROLES).toContain("cliente");
    expect(ALL_ROLES).toContain("admin");
  });

  it("genera hash scrypt con salt casuale e verifica password corrette o errate", () => {
    const h1 = hashPassword("PizzaMargherita!23");
    const h2 = hashPassword("PizzaMargherita!23");

    expect(h1).not.toBe(h2);
    expect(h1.split(":")).toHaveLength(2);
    expect(verifyPassword("PizzaMargherita!23", h1)).toBe(true);
    expect(verifyPassword("PasswordSbagliata", h1)).toBe(false);
    expect(verifyPassword("PizzaMargherita!23", "hash-malformato")).toBe(false);
  });

  it("firma e verifica un userId di sessione e rifiuta token malformati, multi-punto o manomessi", () => {
    const token = signSessionUserId("user-42");
    expect(verifySessionToken(token)).toBe("user-42");

    expect(verifySessionToken(undefined)).toBeNull();
    expect(verifySessionToken("")).toBeNull();
    expect(verifySessionToken("senza-punto")).toBeNull();
    expect(verifySessionToken("parte1.parte2.parte3")).toBeNull();

    const [payload, sig] = token.split(".");
    const tamperedSig = sig.slice(0, -1) + (sig.endsWith("0") ? "1" : "0");
    expect(verifySessionToken(`${payload}.${tamperedSig}`)).toBeNull();
  });

  it("applica i vincoli di AUTH_SECRET in produzione", () => {
    vi.stubEnv("NODE_ENV", "production");

    vi.stubEnv("AUTH_SECRET", "");
    expect(() => signSessionUserId("u1")).toThrow(
      "AUTH_SECRET mancante in ambiente di produzione."
    );

    vi.stubEnv("AUTH_SECRET", "corto");
    expect(() => signSessionUserId("u1")).toThrow(
      "AUTH_SECRET troppo debole in produzione (usa almeno 32 caratteri casuali)."
    );

    vi.stubEnv("AUTH_SECRET", "segreto-produzione-valido-di-almeno-32-caratteri");
    const token = signSessionUserId("u1");
    expect(verifySessionToken(token)).toBe("u1");
  });

  it("recupera userId e user dalla sessione tramite cookies e prisma", async () => {
    const token = signSessionUserId("u-100");
    mocks.cookiesGet.mockReturnValueOnce({ value: token });

    const userId = await getSessionUserId();
    expect(userId).toBe("u-100");

    mocks.cookiesGet.mockReturnValueOnce({ value: token });
    const mockUser = {
      id: "u-100",
      name: "Mario Rossi",
      email: "mario@pizzeria.it",
      role: "gestore",
      phone: "+39333000111",
      points: 50,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    mocks.userFindUnique.mockResolvedValueOnce(mockUser);

    const user = await getSessionUser();
    expect(user).toEqual(mockUser);
    expect(mocks.userFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "u-100" } })
    );
  });

  it("gestisce isDevAuthBypassEnabled solo in development con flag esplicito", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ALLOW_DEV_AUTH_BYPASS", "true");
    expect(isDevAuthBypassEnabled()).toBe(true);

    vi.stubEnv("ALLOW_DEV_AUTH_BYPASS", "false");
    expect(isDevAuthBypassEnabled()).toBe(false);

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_DEV_AUTH_BYPASS", "true");
    expect(isDevAuthBypassEnabled()).toBe(false);
  });

  it("requireRole e requireApiRole gestiscono 401, 403, bypass dev e accesso autorizzato", async () => {
    mocks.cookiesGet.mockReturnValueOnce(undefined);
    expect(await requireRole(["admin"])).toBeNull();

    mocks.cookiesGet.mockReturnValueOnce(undefined);
    const unauthApi = await requireApiRole(["admin"]);
    expect(unauthApi.errorResponse?.status).toBe(401);

    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ALLOW_DEV_AUTH_BYPASS", "true");
    mocks.cookiesGet.mockReturnValueOnce(undefined);
    const bypassApi = await requireApiRole(["admin"]);
    expect(bypassApi.errorResponse).toBeNull();
    expect(bypassApi.isDevBypass).toBe(true);

    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("ALLOW_DEV_AUTH_BYPASS", "");
    const clienteToken = signSessionUserId("u-cliente");
    mocks.cookiesGet.mockReturnValueOnce({ value: clienteToken });
    mocks.userFindUnique.mockResolvedValueOnce({
      id: "u-cliente",
      role: "cliente",
    });

    const forbiddenApi = await requireApiRole(["admin", "gestore"]);
    expect(forbiddenApi.errorResponse?.status).toBe(403);

    const adminToken = signSessionUserId("u-admin");
    mocks.cookiesGet.mockReturnValueOnce({ value: adminToken });
    mocks.userFindUnique.mockResolvedValueOnce({
      id: "u-admin",
      role: "admin",
    });

    const allowedApi = await requireApiRole(["admin"]);
    expect(allowedApi.errorResponse).toBeNull();
    expect(allowedApi.user?.id).toBe("u-admin");
  });
});