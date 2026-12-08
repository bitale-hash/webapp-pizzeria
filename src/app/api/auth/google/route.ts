// src/app/api/auth/google/route 
import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import {
  SESSION_COOKIE_NAME,
  hashPassword,
  signSessionUserId,
} from "../../../../lib/auth";
import { normalizeEmail } from "../../../../lib/validation";

const googleAuthSchema = z.object({
  idToken: z.string().trim().min(10).max(4096).optional(),
  devQuickLogin: z.boolean().optional(),
});

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function getErrorCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

async function verifyGoogleIdToken(idToken: string) {
  const isProduction = process.env.NODE_ENV === "production";
  const expectedClientId = process.env.GOOGLE_CLIENT_ID?.trim();

  if (isProduction && !expectedClientId) {
    return null;
  }

  const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(
    idToken
  )}`;

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;

    const data = await res.json().catch(() => null);
    if (!isPlainRecord(data)) return null;

    if (expectedClientId && String(data.aud ?? "") !== expectedClientId) {
      return null;
    }

    if (data.iss !== undefined) {
      const iss = String(data.iss);
      if (iss !== "accounts.google.com" && iss !== "https://accounts.google.com") {
        return null;
      }
    }

    const emailVerified =
      data.email_verified === true || String(data.email_verified) === "true";
    if (!data.email || !emailVerified) {
      return null;
    }

    if (data.exp !== undefined) {
      const expSeconds = Number(data.exp);
      if (!Number.isFinite(expSeconds) || expSeconds * 1000 <= Date.now()) {
        return null;
      }
    }

    const normalizedEmail = normalizeEmail(String(data.email));
    if (!normalizedEmail) return null;

    const rawName =
      typeof data.name === "string" && data.name.trim()
        ? data.name.trim().slice(0, 100)
        : normalizedEmail.split("@")[0].slice(0, 100);

    return {
      email: normalizedEmail,
      name: rawName,
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido." },
        { status: 400 }
      );
    }

    const parsed = googleAuthSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Dati di accesso Google non validi." },
        { status: 400 }
      );
    }

    const { idToken, devQuickLogin } = parsed.data;
    const isProduction = process.env.NODE_ENV === "production";
    let profile: { email: string; name: string } | null = null;

    if (idToken) {
      if (isProduction && !process.env.GOOGLE_CLIENT_ID?.trim()) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Configura GOOGLE_CLIENT_ID per completare l'accesso con Google.",
          },
          { status: 500 }
        );
      }

      profile = await verifyGoogleIdToken(idToken);
      if (!profile) {
        return NextResponse.json(
          { success: false, error: "Token Google non valido." },
          { status: 401 }
        );
      }
    } else if (!isProduction && devQuickLogin === true) {
      // [SVILUPPO] Accesso rapido Google attivo solo fuori da produzione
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

    const cleanEmail = normalizeEmail(profile.email) ?? profile.email.trim().toLowerCase();

    const userSelect = {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      points: true,
      lastOrderAt: true,
      createdAt: true,
    } as const;

    let user = await prisma.user.findFirst({
      where: { email: { equals: cleanEmail, mode: "insensitive" } },
      select: userSelect,
    });

    if (!user) {
      try {
        user = await prisma.user.create({
          data: {
            name: profile.name,
            email: cleanEmail,
            passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
            phone: null,
            role: "cliente",
            points: 0,
          },
          select: userSelect,
        });
      } catch (createErr: unknown) {
        if (getErrorCode(createErr) === "P2002") {
          user = await prisma.user.findFirst({
            where: { email: { equals: cleanEmail, mode: "insensitive" } },
            select: userSelect,
          });
          if (!user) {
            return NextResponse.json(
              {
                success: false,
                error: "Esiste già un account associato a questi dati.",
                field: "email",
              },
              { status: 409 }
            );
          }
        } else {
          throw createErr;
        }
      }
    }

    const maxAge = isProduction ? 60 * 60 * 24 * 7 : 60 * 60 * 24 * 30;
    const response = NextResponse.json({ success: true, user });

    response.cookies.set(SESSION_COOKIE_NAME, signSessionUserId(user.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: isProduction,
      maxAge,
    });

    return response;
  } catch (error) {
    console.error("Errore POST /api/auth/google:", error);
    return NextResponse.json(
      { success: false, error: "Errore accesso Google" },
      { status: 500 }
    );
  }
}