//tests/unit/mailer.test.ts

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendPasswordResetEmail } from "../../src/lib/mailer";

describe("sendPasswordResetEmail", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("chiama l'API di Resend quando RESEND_API_KEY è configurata", async () => {
    process.env.RESEND_API_KEY = "re_test_12345";
    process.env.MAIL_FROM = "Pizzeria Test <noreply@test.it>";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "",
    });
    vi.stubGlobal("fetch", fetchMock);

    await sendPasswordResetEmail({
      to: "cliente@example.com",
      name: "Mario",
      resetUrl: "http://localhost:3000/reset-password?token=abc123",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer re_test_12345",
          "Content-Type": "application/json",
        },
      })
    );

    const parsedBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(parsedBody.from).toBe("Pizzeria Test <noreply@test.it>");
    expect(parsedBody.to).toEqual(["cliente@example.com"]);
    expect(parsedBody.subject).toBe("Reimposta la tua password");
    expect(parsedBody.html).toContain("Ciao Mario,");
    expect(parsedBody.html).toContain(
      "http://localhost:3000/reset-password?token=abc123"
    );
  });

  it("usa il mittente di default onboarding@resend.dev se MAIL_FROM non è impostato", async () => {
    process.env.RESEND_API_KEY = "re_test_12345";
    delete process.env.MAIL_FROM;

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "",
    });
    vi.stubGlobal("fetch", fetchMock);

    await sendPasswordResetEmail({
      to: "cliente@example.com",
      name: "",
      resetUrl: "http://localhost:3000/reset-password?token=abc123",
    });

    const parsedBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(parsedBody.from).toBe("Pizzeria <onboarding@resend.dev>");
    expect(parsedBody.html).toContain("Ciao utente,");
  });

  it("lancia un errore se Resend risponde con status non ok", async () => {
    process.env.RESEND_API_KEY = "re_test_12345";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => "Invalid API key",
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      sendPasswordResetEmail({
        to: "cliente@example.com",
        name: "Mario",
        resetUrl: "http://localhost:3000/reset-password?token=abc123",
      })
    ).rejects.toThrow("Errore invio email reset (403): Invalid API key");
  });

  it("non chiama fetch se RESEND_API_KEY non è presente", async () => {
    delete process.env.RESEND_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      sendPasswordResetEmail({
        to: "cliente@example.com",
        name: "Mario",
        resetUrl: "http://localhost:3000/reset-password?token=abc123",
      })
    ).resolves.toBeUndefined();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});