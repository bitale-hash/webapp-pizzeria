// src/app/api/auth/google/route.ts
import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "../../../../lib/prisma";
import {
  SESSION_COOKIE_NAME,
  hashPassword,
  signSessionUserId,
} from "../../../../lib/auth";
import { normalizeEmail } from "../../../../lib/validation";

async function verifyGoogleIdToken(idToken: string) {
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction && !process.env.GOOGLE_CLIENT_ID) {
    return null;
  }

  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  if (!res.ok) return null;

  const data = await res.json();
  if (
    process.env.GOOGLE_CLIENT_ID &&
    data.aud !== process.env.GOOGLE_CLIENT_ID
  ) {
    return null;
  }

  if (!data.email || data.email_verified !== "true") {
    return null;
  }

  return {
    email: normalizeEmail(String(data.email)),
    name: String(data.name || data.email.split("@")[0]),
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido." },
        { status: 400 }
      );
    }

    const isProduction = process.env.NODE_ENV === "production";
    let profile: { email: string; name: string } | null = null;

    if (body.idToken) {
      if (isProduction && !process.env.GOOGLE_CLIENT_ID) {
        return NextResponse.json(
          {
            success: false,
            error: "Configura GOOGLE_CLIENT_ID per completare l'accesso con Google.",
          },
          { status: 500 }
        );
      }

      profile = await verifyGoogleIdToken(String(body.idToken));
      if (!profile) {
        return NextResponse.json(
          { success: false, error: "Token Google non valido." },
          { status: 401 }
        );
      }
    } else if (!isProduction && body.devQuickLogin) {
      // [SVILUPPO] Accesso rapido Google per test senza configurazione OAuth Google Cloud
      profile = {
        email: "cliente.google@test.it",
        name: "Giulia Verdi (Google)",
      };
    } else {
      return NextResponse.json(
        {
          success: false,
          error:
            "Configura GOOGLE_CLIENT_ID per completare l'accesso con Google.",
        },
        { status: 400 }
      );
    }

    let user = await prisma.user.findFirst({
      where: { email: { equals: profile.email, mode: "insensitive" } },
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
      user = await prisma.user.create({
        data: {
          name: profile.name,
          email: profile.email,
          passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
          phone: null,
          role: "cliente",
          points: 0,
        },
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
    }

    const maxAge = isProduction
      ? 60 * 60 * 24 * 7
      : 60 * 60 * 24 * 30;

    const response = NextResponse.json({ success: true, user });

    response.cookies.set(SESSION_COOKIE_NAME, signSessionUserId(user.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: isProduction,
      maxAge,
    });

    return response;
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json(
        {
          success: false,
          error: "Esiste già un account associato a questi dati.",
          field: "email",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { success: false, error: error?.message || "Errore accesso Google" },
      { status: 500 }
    );
  }
}