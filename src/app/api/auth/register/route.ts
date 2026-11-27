// src/app/api/auth/register/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import {
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionUserId,
} from "../../../../lib/auth";
import {
  normalizeEmail,
  normalizePhone,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from "../../../../lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const email = normalizeEmail(String(body.email ?? ""));
    const password = String(body.password ?? "");
    const phone = normalizePhone(String(body.phone ?? ""));

    const nameCheck = validateName(name);
    if (!nameCheck.valid) {
      return NextResponse.json(
        { success: false, error: nameCheck.error },
        { status: 400 }
      );
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return NextResponse.json(
        { success: false, error: emailCheck.error },
        { status: 400 }
      );
    }

    const phoneCheck = validatePhone(phone, false);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, error: phoneCheck.error },
        { status: 400 }
      );
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return NextResponse.json(
        { success: false, error: passwordCheck.error },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: "Esiste già un account con questa email." },
        { status: 409 }
      );
    }

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
        phone: phone || null,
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

    const response = NextResponse.json(
      { success: true, user },
      { status: 201 }
    );

    response.cookies.set(SESSION_COOKIE_NAME, signSessionUserId(user.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30, // 30 giorni
    });

    return response;
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Errore durante la registrazione",
      },
      { status: 500 }
    );
  }
}

/* ⚠️ Cosa è solo per la fase di sviluppo
maxAge: 60 * 60 * 24 * 30 (30 giorni) */