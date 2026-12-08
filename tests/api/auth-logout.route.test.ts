//tests/api/auth-logout.route.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  POST,
  isSessionTokenRevoked,
  resetRevokedSessionsStore,
} from "../../src/app/api/auth/logout/route";

function makeLogoutReq(cookieValue?: string) {
  return new Request("http://localhost:3000/api/auth/logout", {
    method: "POST",
    headers: cookieValue ? { cookie: `pizzeria_session=${cookieValue}` } : {},
  });
}

describe("API /api/auth/logout", () => {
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

  it("azzera il cookie di sessione, revoca il token se presente e restituisce 200", async () => {
    const res = await POST(makeLogoutReq("signed-session-token-123"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ success: true });
    expect(isSessionTokenRevoked("signed-session-token-123")).toBe(true);

    const cookie = res.cookies.get("pizzeria_session");
    expect(cookie).toBeDefined();
    expect(cookie?.value).toBe("");
    expect(cookie?.maxAge).toBe(0);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(cookie?.path).toBe("/");
    expect(cookie?.secure).toBe(false);
  });

  it("è idempotente anche se l'utente non ha un cookie di sessione", async () => {
    const res = await POST(makeLogoutReq());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(res.cookies.get("pizzeria_session")?.value).toBe("");
  });

  it("imposta secure=true e il dominio configurato se presente in produzione", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_COOKIE_DOMAIN", ".pizzeriadamario.it");

    const res = await POST(makeLogoutReq("prod-session-token"));
    expect(res.status).toBe(200);

    const cookie = res.cookies.get("pizzeria_session");
    expect(cookie?.secure).toBe(true);
    expect(cookie?.domain).toBe(".pizzeriadamario.it");
  });
});