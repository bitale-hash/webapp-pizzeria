//tests/api/reset-password.test.ts

import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, hashPasswordMock } = vi.hoisted(() => ({
  prismaMock: {
    user: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
  hashPasswordMock: vi.fn(() => "hashed_new_password"),
}));

vi.mock("../../src/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("../../src/lib/auth", () => ({
  hashPassword: hashPasswordMock,
}));

import { POST } from "../../src/app/api/auth/reset-password/route";

function createJsonRequest(body: unknown) {
  return new Request("http://localhost:3000/api/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/reset-password", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("restituisce 400 se le due password non coincidono", async () => {
    const res = await POST(
      createJsonRequest({
        token: "valid-token",
        newPassword: "Password123",
        confirmPassword: "Password999",
      })
    );
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toBe("La nuova password e la conferma non coincidono.");
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("restituisce 400 se la password non rispetta i requisiti di sicurezza", async () => {
    const res = await POST(
      createJsonRequest({
        token: "valid-token",
        newPassword: "123",
        confirmPassword: "123",
      })
    );
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("restituisce 400 se il token non è valido o è scaduto", async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);

    const res = await POST(
      createJsonRequest({
        token: "expired-or-unknown-token",
        newPassword: "Password123",
        confirmPassword: "Password123",
      })
    );
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toBe("Il link di recupero non è valido o è scaduto.");
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it("aggiorna passwordHash e azzera i campi reset se il token è valido", async () => {
    const rawToken = "my-secret-reset-token";
    const expectedHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    prismaMock.user.findFirst.mockResolvedValue({
      id: "user_42",
    });
    prismaMock.user.update.mockResolvedValue({});

    const res = await POST(
      createJsonRequest({
        token: rawToken,
        newPassword: "NuovaPassword1",
        confirmPassword: "NuovaPassword1",
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.message).toBe(
      "Password reimpostata con successo. Ora puoi accedere."
    );

    const findArg = prismaMock.user.findFirst.mock.calls[0][0];
    expect(findArg?.where?.resetPasswordTokenHash).toBe(expectedHash);

    expect(hashPasswordMock).toHaveBeenCalledWith("NuovaPassword1");
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "user_42" },
      data: {
        passwordHash: "hashed_new_password",
        resetPasswordTokenHash: null,
        resetPasswordExpiresAt: null,
      },
    });
  });

  it("restituisce 500 in caso di errore imprevisto del server", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    prismaMock.user.findFirst.mockRejectedValue(new Error("DB error"));

    const res = await POST(
      createJsonRequest({
        token: "some-token",
        newPassword: "NuovaPassword1",
        confirmPassword: "NuovaPassword1",
      })
    );
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.success).toBe(false);
    expect(json.error).toBe(
      "Errore interno durante il reset della password."
    );
  });
});