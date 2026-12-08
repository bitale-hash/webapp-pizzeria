// src/lib/otp.ts
import crypto from "crypto";

const SECRET =
  process.env.AUTH_SECRET || "dev-only-secret-change-in-production";

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function signOtpChallenge(target: string, code: string): string {
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minuti
  const payload = Buffer.from(
    JSON.stringify({ target, code, expiresAt })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOtpChallenge(
  token: string,
  expectedTarget: string,
  submittedCode: string
): { ok: boolean; error?: string } {
  if (!token || !token.includes(".")) {
    return { ok: false, error: "Codice di verifica non valido o scaduto." };
  }

  const [payload, sig] = token.split(".");
  const expectedSig = crypto
    .createHmac("sha256", SECRET)
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, error: "Firma del codice di verifica non valida." };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );
    if (
      typeof parsed?.expiresAt !== "number" ||
      !Number.isFinite(parsed.expiresAt)
    ) {
      return { ok: false, error: "Errore nella verifica del codice." };
    }
    if (Date.now() > parsed.expiresAt) {
      return { ok: false, error: "Il codice è scaduto. Richiedine uno nuovo." };
    }
    if (
      parsed.target !== expectedTarget ||
      parsed.code !== submittedCode.trim()
    ) {
      return { ok: false, error: "Il codice inserito non corrisponde." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Errore nella verifica del codice." };
  }
}