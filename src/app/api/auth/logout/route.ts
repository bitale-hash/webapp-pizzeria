//api/auth/logout/route

import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "../../../../lib/auth";

const globalForSessionRevocation = globalThis as typeof globalThis & {
  __revokedSessionTokens?: Set<string>;
};

const revokedSessionTokens =
  globalForSessionRevocation.__revokedSessionTokens ?? new Set<string>();
globalForSessionRevocation.__revokedSessionTokens = revokedSessionTokens;

export function isSessionTokenRevoked(token: string | undefined | null): boolean {
  if (!token) return false;
  return revokedSessionTokens.has(token);
}

export function resetRevokedSessionsStore(): void {
  revokedSessionTokens.clear();
}

function extractSessionCookieValue(request?: Request): string | null {
  if (!request) return null;
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const name = trimmed.slice(0, eqIndex).trim();
    if (name === SESSION_COOKIE_NAME) {
      return decodeURIComponent(trimmed.slice(eqIndex + 1).trim());
    }
  }
  return null;
}

export async function POST(request?: Request) {
  try {
    const token = extractSessionCookieValue(request);
    if (token) {
      revokedSessionTokens.add(token);
    }

    const isProduction = process.env.NODE_ENV === "production";
    const configuredDomain = process.env.SESSION_COOKIE_DOMAIN?.trim();

    const response = NextResponse.json(
      { success: true },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

    response.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: isProduction,
      ...(configuredDomain ? { domain: configuredDomain } : {}),
      maxAge: 0,
      expires: new Date(0),
    });

    return response;
  } catch (error: unknown) {
    console.error("Errore durante il logout:", error);
    return NextResponse.json(
      { success: false, error: "Errore durante il logout" },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}