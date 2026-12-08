//tests/api/auth-check-email.route.test.ts

// tests/api/auth-check-email.route.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    findFirst: vi.fn(),
    normalizeEmail: vi.fn(),
    validateEmail: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: mocks.findFirst,
    },
  },
}));

vi.mock("../../src/lib/validation", () => ({
  normalizeEmail: mocks.normalizeEmail,
  validateEmail: mocks.validateEmail,
}));

import { POST } from "../../src/app/api/auth/check-email/route";

function makeReq(
  body?: unknown,
  headers: Record<string, string> = { "x-forwarded-for": "198.51.100.10" }
) {
  return new Request("http://localhost:3000/api/auth/check-email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body:
      body !== undefined
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe("API /api/auth/check-email", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T15:00:00.000Z"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.normalizeEmail.mockImplementation((v: string) => v.trim().toLowerCase());
    mocks.validateEmail.mockReturnValue({ valid: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("valida JSON non valido, payload non-oggetto (array/null), schema e formato email", async () => {
    expect((await POST(makeReq("{bad", { "x-forwarded-for": "10.0.0.1" }))).status).toBe(400);
    expect((await POST(makeReq(["arr"], { "x-forwarded-for": "10.0.0.2" }))).status).toBe(400);
    expect((await POST(makeReq(null, { "x-forwarded-for": "10.0.0.3" }))).status).toBe(400);
    expect((await POST(makeReq({ email: "" }, { "x-forwarded-for": "10.0.0.4" }))).status).toBe(400);

    mocks.validateEmail.mockReturnValueOnce({
      valid: false,
      error: "Formato email non valido.",
    });
    const invalidEmailRes = await POST(
      makeReq({ email: "utente@" }, { "x-forwarded-for": "10.0.0.5" })
    );
    expect(invalidEmailRes.status).toBe(400);
    expect(await invalidEmailRes.json()).toEqual({
      success: false,
      error: "Formato email non valido.",
    });
  });

  it("normalizza l'email e restituisce exists: true o false", async () => {
    mocks.findFirst.mockResolvedValueOnce({ id: "u-1" });
    const resTrue = await POST(
      makeReq({ email: "  MARIO@PIZZERIA.IT  " }, { "x-forwarded-for": "10.0.1.1" })
    );
    expect(resTrue.status).toBe(200);
    expect(await resTrue.json()).toEqual({ success: true, exists: true });
    expect(mocks.normalizeEmail).toHaveBeenCalledWith("MARIO@PIZZERIA.IT");
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { email: { equals: "mario@pizzeria.it", mode: "insensitive" } },
      select: { id: true },
    });

    mocks.findFirst.mockResolvedValueOnce(null);
    const resFalse = await POST(
      makeReq({ email: "nuovo@pizzeria.it" }, { "x-forwarded-for": "10.0.1.2" })
    );
    expect(resFalse.status).toBe(200);
    expect(await resFalse.json()).toEqual({ success: true, exists: false });
  });

  it("applica rate limit 429 con Retry-After su x-real-ip/x-forwarded-for e ripulisce entry scadute", async () => {
    mocks.findFirst.mockResolvedValue(null);

    for (let i = 0; i < 20; i++) {
      const r = await POST(
        makeReq(
          { email: `test${i}@pizzeria.it` },
          { "x-real-ip": "203.0.113.50", "x-forwarded-for": `10.9.9.${i}` }
        )
      );
      expect(r.status).toBe(200);
    }

    const blocked = await POST(
      makeReq(
        { email: "extra@pizzeria.it" },
        { "x-real-ip": "203.0.113.50", "x-forwarded-for": "10.9.9.99" }
      )
    );
    expect(blocked.status).toBe(429);
    const retryAfter = Number(blocked.headers.get("Retry-After"));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(600);

    // Avanza oltre i 10 minuti: la entry scade e viene ripulita dalla Map
    vi.advanceTimersByTime(10 * 60 * 1000 + 1000);

    const afterReset = await POST(
      makeReq({ email: "after@pizzeria.it" }, { "x-real-ip": "203.0.113.50" })
    );
    expect(afterReset.status).toBe(200);
  });

  it("gestisce errori imprevisti del database con 500", async () => {
    mocks.findFirst.mockRejectedValueOnce(new Error("DB error"));
    const res = await POST(
      makeReq({ email: "err@pizzeria.it" }, { "x-forwarded-for": "10.0.3.5" })
    );
    expect(res.status).toBe(500);
  });
});