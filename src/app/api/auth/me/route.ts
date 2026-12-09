//src/app/api/auth/me/route
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { SESSION_COOKIE_NAME, getSessionUserId } from "../../../../lib/auth";
import { isSessionTokenRevoked } from "../logout/route";

export const dynamic = "force-dynamic";

function isAccountDisabled(user: Record<string, unknown>): boolean {
  if ("isActive" in user && user.isActive === false) {
    return true;
  }
  if ("blockedAt" in user && Boolean(user.blockedAt)) {
    return true;
  }
  return false;
}

function extractSessionCookieValue(request?: Request): string | null {
  if (!request) return null;
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const name = trimmed.slice(0, eqIndex).trim();
    if (name === SESSION_COOKIE_NAME) {
      const rawVal = trimmed.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

function clearSessionCookie(response: NextResponse) {
  const isProduction = process.env.NODE_ENV === "production";
  const configuredDomain = process.env.SESSION_COOKIE_DOMAIN?.trim();

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isProduction,
    ...(configuredDomain ? { domain: configuredDomain } : {}),
    maxAge: 0,
    expires: new Date(0),
  });
}

export async function GET(request?: Request) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const rawToken = extractSessionCookieValue(request);
    if (rawToken && isSessionTokenRevoked(rawToken)) {
      const response = NextResponse.json(
        { success: true, user: null },
        { headers: noStoreHeaders }
      );
      clearSessionCookie(response);
      return response;
    }

    const userId = await getSessionUserId();

    if (!userId) {
      return NextResponse.json(
        { success: true, user: null },
        { headers: noStoreHeaders }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        points: true,
        lastOrderAt: true,
        createdAt: true,
      },
    });

    if (!user) {
      const response = NextResponse.json(
        { success: true, user: null },
        { headers: noStoreHeaders }
      );
      clearSessionCookie(response);
      return response;
    }

    if (isAccountDisabled(user as Record<string, unknown>)) {
      const response = NextResponse.json(
        { success: true, user: null },
        { headers: noStoreHeaders }
      );
      clearSessionCookie(response);
      return response;
    }

    return NextResponse.json(
      { success: true, user },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error("Errore GET /api/auth/me:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore nel recupero della sessione",
        user: null,
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}