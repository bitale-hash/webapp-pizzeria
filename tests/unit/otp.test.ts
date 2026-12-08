//tests/unit/otp.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import crypto from "crypto";
import {
  generateOtpCode,
  signOtpChallenge,
  verifyOtpChallenge,
} from "../../src/lib/otp";

describe("lib/otp - Unit Tests", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("genera un codice OTP numerico a 6 cifre compreso tra 100000 e 999999", () => {
    for (let i = 0; i < 25; i++) {
      const code = generateOtpCode();
      expect(code).toMatch(/^\d{6}$/);
      const num = Number(code);
      expect(num).toBeGreaterThanOrEqual(100000);
      expect(num).toBeLessThanOrEqual(999999);
    }
  });

  it("firma e verifica correttamente un codice valido entro la scadenza", () => {
    const target = "+393331234567";
    const code = "482910";
    const token = signOtpChallenge(target, code);

    const res = verifyOtpChallenge(token, target, " 482910 ");
    expect(res).toEqual({ ok: true });
  });

  it("rifiuta token malformati, vuoti, troncati o con firma manomessa", () => {
    const token = signOtpChallenge("+393331234567", "123456");

    expect(verifyOtpChallenge("", "+393331234567", "123456")).toEqual({
      ok: false,
      error: "Codice di verifica non valido o scaduto.",
    });
    expect(verifyOtpChallenge("token-senza-punto", "+393331234567", "123456")).toEqual({
      ok: false,
      error: "Codice di verifica non valido o scaduto.",
    });

    const [payload, sig] = token.split(".");
    // Firma troncata (lunghezza diversa)
    expect(
      verifyOtpChallenge(`${payload}.${sig.slice(0, 4)}`, "+393331234567", "123456")
    ).toEqual({
      ok: false,
      error: "Firma del codice di verifica non valida.",
    });

    // Firma alterata (stessa lunghezza, byte diversi)
    const tamperedSig = sig.slice(0, -1) + (sig.endsWith("a") ? "b" : "a");
    expect(
      verifyOtpChallenge(`${payload}.${tamperedSig}`, "+393331234567", "123456")
    ).toEqual({
      ok: false,
      error: "Firma del codice di verifica non valida.",
    });
  });

  it("rifiuta codici scaduti dopo 10 minuti", () => {
    const target = "+393331234567";
    const code = "654321";
    const token = signOtpChallenge(target, code);

    vi.advanceTimersByTime(10 * 60 * 1000 + 1000);

    expect(verifyOtpChallenge(token, target, code)).toEqual({
      ok: false,
      error: "Il codice è scaduto. Richiedine uno nuovo.",
    });
  });

  it("rifiuta quando target o codice inserito non corrispondono", () => {
    const token = signOtpChallenge("+393331234567", "111222");

    expect(verifyOtpChallenge(token, "+393999999999", "111222")).toEqual({
      ok: false,
      error: "Il codice inserito non corrisponde.",
    });
    expect(verifyOtpChallenge(token, "+393331234567", "999888")).toEqual({
      ok: false,
      error: "Il codice inserito non corrisponde.",
    });
  });

  it("rifiuta payload con JSON malformato o expiresAt non valido", () => {
    const secret = process.env.AUTH_SECRET || "dev-only-secret-change-in-production";

    const makeSignedPayload = (rawPayload: string) => {
      const payload = Buffer.from(rawPayload, "utf8").toString("base64url");
      const sig = crypto
        .createHmac("sha256", secret)
        .update(payload)
        .digest("base64url");
      return `${payload}.${sig}`;
    };

    const invalidJsonToken = makeSignedPayload("{not-valid-json");
    expect(verifyOtpChallenge(invalidJsonToken, "+393331234567", "123456")).toEqual({
      ok: false,
      error: "Errore nella verifica del codice.",
    });

    const nanExpiryToken = makeSignedPayload(
      JSON.stringify({ target: "+393331234567", code: "123456", expiresAt: Number.NaN })
    );
    expect(verifyOtpChallenge(nanExpiryToken, "+393331234567", "123456")).toEqual({
      ok: false,
      error: "Errore nella verifica del codice.",
    });
  });

  it("rispetta AUTH_SECRET quando il modulo viene ricaricato con vi.resetModules()", async () => {
    vi.stubEnv("AUTH_SECRET", "segreto-primo-test");
    vi.resetModules();
    const modA = await import("../../src/lib/otp");
    const tokenA = modA.signOtpChallenge("+393331234567", "777888");
    expect(modA.verifyOtpChallenge(tokenA, "+393331234567", "777888")).toEqual({
      ok: true,
    });

    vi.stubEnv("AUTH_SECRET", "segreto-diverso");
    vi.resetModules();
    const modB = await import("../../src/lib/otp");
    expect(modB.verifyOtpChallenge(tokenA, "+393331234567", "777888")).toEqual({
      ok: false,
      error: "Firma del codice di verifica non valida.",
    });
  });
});