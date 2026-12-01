// src/app/api/auth/login/route.ts

import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  verifyPassword,
} from "../../../../lib/auth";
import { normalizeEmail, validateEmail } from "../../../../lib/validation";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Inserisci email e password.").max(150),
  password: z.string().min(1, "Inserisci email e password.").max(200),
});

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido." },
        { status: 400 }
      );
    }

    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Inserisci email e password.",
        },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const password = parsed.data.password;

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return NextResponse.json(
        { success: false, error: emailCheck.error },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        role: true,
        phone: true,
        points: true,
        lastOrderAt: true,
        createdAt: true,
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { success: false, error: "Email o password non corretti." },
        { status: 401 }
      );
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      points: user.points,
      lastOrderAt: user.lastOrderAt,
      createdAt: user.createdAt,
    };

    const isProduction = process.env.NODE_ENV === "production";
    const maxAge = isProduction
      ? 60 * 60 * 24 * 7 // 7 giorni in produzione
      : 60 * 60 * 24 * 30; // 30 giorni in sviluppo

    const response = NextResponse.json({ success: true, user: safeUser });

    response.cookies.set(SESSION_COOKIE_NAME, signSessionUserId(user.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: isProduction,
      maxAge,
    });

    return response;
  } catch (error) {
    console.error("Errore durante il login:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore durante il login",
      },
      { status: 500 }
    );
  }
}