// src/app/api/auth/register/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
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

const registerSchema = z.object({
  name: z.string().trim().min(1, "Il nome è obbligatorio.").max(120),
  email: z.string().trim().min(1, "L'email è obbligatoria.").max(150),
  password: z.string().min(1, "La password è obbligatoria.").max(200),
  phone: z.string().trim().max(40).optional().default(""),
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

    const parsed = registerSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dati di registrazione non validi.",
        },
        { status: 400 }
      );
    }

    const name = parsed.data.name;
    const email = normalizeEmail(parsed.data.email);
    const password = parsed.data.password;
    const normalizedPhone = normalizePhone(parsed.data.phone);
    const phone = normalizedPhone || null;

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

    const phoneCheck = validatePhone(normalizedPhone, false);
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

    const existingEmail = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });

    if (existingEmail) {
      return NextResponse.json(
        {
          success: false,
          error: "Esiste già un account con questa email.",
          field: "email",
        },
        { status: 409 }
      );
    }

    if (phone) {
      const existingPhone = await prisma.user.findFirst({
        where: { phone },
        select: { id: true },
      });

      if (existingPhone) {
        return NextResponse.json(
          {
            success: false,
            error: "Questo numero di telefono è già associato a un altro account.",
            field: "phone",
          },
          { status: 409 }
        );
      }
    }

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
        phone,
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

    const isProduction = process.env.NODE_ENV === "production";
    const maxAge = isProduction
      ? 60 * 60 * 24 * 7 // 7 giorni in produzione
      : 60 * 60 * 24 * 30; // 30 giorni in sviluppo

    const response = NextResponse.json(
      { success: true, user },
      { status: 201 }
    );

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
      const target = String(error?.meta?.target ?? "").toLowerCase();
      if (target.includes("phone")) {
        return NextResponse.json(
          {
            success: false,
            error: "Questo numero di telefono è già associato a un altro account.",
            field: "phone",
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        {
          success: false,
          error: "Esiste già un account con questa email.",
          field: "email",
        },
        { status: 409 }
      );
    }
    console.error("Errore durante la registrazione:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore durante la registrazione",
      },
      { status: 500 }
    );
  }
}