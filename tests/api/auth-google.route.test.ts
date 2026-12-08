// tests/api/auth-google.route.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    findFirst: vi.fn(),
    create: vi.fn(),
    hashPassword: vi.fn(),
    signSessionUserId: vi.fn(),
    normalizeEmail: vi.fn(),
    fetchMock: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: mocks.findFirst,
      create: mocks.create,
    },
  },
}));

vi.mock("../../src/lib/auth", () => ({
  SESSION_COOKIE_NAME: "pizzeria_session",
  hashPassword: mocks.hashPassword,
  signSessionUserId: mocks.signSessionUserId,
}));

vi.mock("../../src/lib/validation", () => ({
  normalizeEmail: mocks.normalizeEmail,
}));

import { POST } from "../../src/app/api/auth/google/route";

function makeReq(body?: unknown) {
  return new Request("http://localhost:3000/api/auth/google", {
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

describe("API /api/auth/google", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("GOOGLE_CLIENT_ID", "google-client-123");
    mocks.normalizeEmail.mockImplementation((v: string) => v.trim().toLowerCase());
    mocks.hashPassword.mockReturnValue("random-hashed-pw");
    mocks.signSessionUserId.mockReturnValue("signed-session-token");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("valida JSON non valido, payload non-oggetto, schema e assenza credenziali", async () => {
    expect((await POST(makeReq("{bad"))).status).toBe(400);
    expect((await POST(makeReq(["arr"]))).status).toBe(400);
    expect((await POST(makeReq({ idToken: "short" }))).status).toBe(400);
    expect((await POST(makeReq({ devQuickLogin: "yes" }))).status).toBe(400);
    expect((await POST(makeReq({}))).status).toBe(400);
  });

  it("verifica idToken Google (aud, iss, email_verified, scadenza) e rifiuta token non validi (401)", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    });
    expect((await POST(makeReq({ idToken: "valid-looking-token-123" }))).status).toBe(401);

    // Audience errata
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        aud: "wrong-client-id",
        email: "mario@gmail.com",
        email_verified: "true",
      }),
    });
    expect((await POST(makeReq({ idToken: "valid-looking-token-123" }))).status).toBe(401);

    // Issuer errato
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        aud: "google-client-123",
        iss: "https://evil.example.com",
        email: "mario@gmail.com",
        email_verified: "true",
      }),
    });
    expect((await POST(makeReq({ idToken: "valid-looking-token-123" }))).status).toBe(401);

    // Email non verificata
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        aud: "google-client-123",
        email: "mario@gmail.com",
        email_verified: false,
      }),
    });
    expect((await POST(makeReq({ idToken: "valid-looking-token-123" }))).status).toBe(401);

    // Token scaduto
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        aud: "google-client-123",
        email: "mario@gmail.com",
        email_verified: "true",
        exp: Math.floor(Date.now() / 1000) - 60,
      }),
    });
    expect((await POST(makeReq({ idToken: "valid-looking-token-123" }))).status).toBe(401);
  });

  it("restituisce 500 in produzione se GOOGLE_CLIENT_ID non è configurato", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("GOOGLE_CLIENT_ID", "");

    const res = await POST(makeReq({ idToken: "valid-google-id-token-abc" }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      success: false,
      error: "Configura GOOGLE_CLIENT_ID per completare l'accesso con Google.",
    });
  });

  it("crea un nuovo utente cliente su token valido e imposta il cookie di sessione", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        aud: "google-client-123",
        iss: "https://accounts.google.com",
        email: "  MARIO@GMAIL.COM ",
        email_verified: "true",
        name: "Mario Rossi",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    mocks.findFirst.mockResolvedValueOnce(null);

    const createdUser = {
      id: "u-google-1",
      name: "Mario Rossi",
      email: "mario@gmail.com",
      role: "cliente",
      phone: null,
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    };
    mocks.create.mockResolvedValueOnce(createdUser);

    const res = await POST(makeReq({ idToken: "valid-google-id-token-abc" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, user: createdUser });
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: "Mario Rossi",
          email: "mario@gmail.com",
          role: "cliente",
          points: 0,
        }),
      })
    );
    expect(res.cookies.get("pizzeria_session")?.value).toBe("signed-session-token");
    expect(res.cookies.get("pizzeria_session")?.httpOnly).toBe(true);
  });

  it("accede con un utente già esistente senza crearne uno nuovo", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        aud: "google-client-123",
        email: "esistente@gmail.com",
        email_verified: true,
        name: "Luigi Bianchi",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const existingUser = {
      id: "u-existing-1",
      name: "Luigi Bianchi",
      email: "esistente@gmail.com",
      role: "cliente",
      phone: "+393331234567",
      points: 25,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    };
    mocks.findFirst.mockResolvedValueOnce(existingUser);

    const res = await POST(makeReq({ idToken: "valid-google-id-token-existing" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, user: existingUser });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("supporta devQuickLogin fuori da produzione e lo blocca in produzione", async () => {
    const existingUser = {
      id: "u-dev-1",
      name: "Giulia Verdi (Google)",
      email: "cliente.google@test.it",
      role: "cliente",
      phone: null,
      points: 10,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    };
    mocks.findFirst.mockResolvedValueOnce(existingUser);

    const devRes = await POST(makeReq({ devQuickLogin: true }));
    expect(devRes.status).toBe(200);
    expect(await devRes.json()).toEqual({ success: true, user: existingUser });

    vi.stubEnv("NODE_ENV", "production");
    const prodRes = await POST(makeReq({ devQuickLogin: true }));
    expect(prodRes.status).toBe(400);
  });

  it("gestisce P2002 recuperando l'utente o restituendo 409 e nasconde dettagli interni su 500", async () => {
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        aud: "google-client-123",
        email: "race@gmail.com",
        email_verified: "true",
      }),
    });

    const racedUser = {
      id: "u-race-1",
      name: "Race User",
      email: "race@gmail.com",
      role: "cliente",
      phone: null,
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    };

    mocks.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(racedUser);
    mocks.create.mockRejectedValueOnce({ code: "P2002" });

    const raceRes = await POST(makeReq({ idToken: "valid-google-id-token-race" }));
    expect(raceRes.status).toBe(200);
    expect(await raceRes.json()).toEqual({ success: true, user: racedUser });

    // P2002 senza utente trovato al secondo controllo -> 409
    mocks.fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        aud: "google-client-123",
        email: "conflict@gmail.com",
        email_verified: "true",
      }),
    });
    mocks.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    mocks.create.mockRejectedValueOnce({ code: "P2002" });

    const conflictRes = await POST(makeReq({ idToken: "valid-google-id-token-conflict" }));
    expect(conflictRes.status).toBe(409);
    expect(await conflictRes.json()).toEqual({
      success: false,
      error: "Esiste già un account associato a questi dati.",
      field: "email",
    });

    mocks.findFirst.mockRejectedValueOnce(new Error("Sensitive DB stack trace"));
    const errRes = await POST(makeReq({ devQuickLogin: true }));
    expect(errRes.status).toBe(500);
    expect(await errRes.json()).toEqual({
      success: false,
      error: "Errore accesso Google",
    });
  });
});