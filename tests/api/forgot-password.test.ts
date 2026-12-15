//tests/api/forgot-password.test.ts
import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, mailerMock } = vi.hoisted(() => ({
  prismaMock: {
    user: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
  mailerMock: {
    sendPasswordResetEmail: vi.fn(),
  },
}));

vi.mock("../../src/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("../../src/lib/mailer", () => mailerMock);

import { POST } from "../../src/app/api/auth/forgot-password/route";

function createJsonRequest(body: unknown) {
  return new Request("http://localhost:3000/api/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/forgot-password", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.APP_URL = "http://localhost:3000";
  });

  it("restituisce 400 se il body non è un oggetto JSON valido", async () => {
    const req = new Request("http://localhost:3000/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "non-valido",
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toBe("Corpo della richiesta non valido.");
  });

  it("restituisce 400 se l'email è vuota o non valida", async () => {
    const res = await POST(createJsonRequest({ email: "email-sbagliata" }));
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("restituisce 200 con messaggio generico anche se l'email non esiste nel DB", async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);

    const res = await POST(createJsonRequest({ email: "inesistente@test.it" }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.message).toContain("Se l'indirizzo email è registrato");
    expect(prismaMock.user.update).not.toHaveBeenCalled();
    expect(mailerMock.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it("salva l'hash del token sul DB e invia l'email se l'utente esiste", async () => {
    prismaMock.user.findFirst.mockResolvedValue({
      id: "user_1",
      name: "Mario Rossi",
      email: "mario@test.it",
    });
    prismaMock.user.update.mockResolvedValue({});
    mailerMock.sendPasswordResetEmail.mockResolvedValue(undefined);

    const res = await POST(createJsonRequest({ email: "  MARIO@Test.it  " }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);

    expect(prismaMock.user.update).toHaveBeenCalledTimes(1);
    const updateArg = prismaMock.user.update.mock.calls[0][0];
    expect(updateArg.where).toEqual({ id: "user_1" });
    expect(updateArg.data.resetPasswordTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(updateArg.data.resetPasswordExpiresAt).toBeInstanceOf(Date);

    expect(mailerMock.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    const mailArg = mailerMock.sendPasswordResetEmail.mock.calls[0][0];
    expect(mailArg.to).toBe("mario@test.it");
    expect(mailArg.name).toBe("Mario Rossi");

    const url = new URL(mailArg.resetUrl);
    const rawToken = url.searchParams.get("token")!;
    const expectedHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    expect(updateArg.data.resetPasswordTokenHash).toBe(expectedHash);
  });

  it("restituisce 500 se il database lancia un'eccezione", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    prismaMock.user.findFirst.mockRejectedValue(new Error("DB offline"));

    const res = await POST(createJsonRequest({ email: "mario@test.it" }));
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.success).toBe(false);
    expect(json.error).toBe(
      "Errore interno durante la richiesta di recupero password."
    );
  });
});