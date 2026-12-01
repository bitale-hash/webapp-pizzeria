// src/app/api/auth/phone/verify-otp/route.ts
import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../../../../../lib/prisma";
import {
  SESSION_COOKIE_NAME,
  hashPassword,
  signSessionUserId,
} from "../../../../../lib/auth";
import {
  normalizePhone,
  validateName,
  validatePhone,
} from "../../../../../lib/validation";
import { verifyOtpChallenge } from "../../../../../lib/otp";

const verifyOtpSchema = z.object({
  phone: z.string().trim().min(1, "Inserisci un numero di telefono.").max(40),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Inserisci il codice OTP a 6 cifre."),
  challengeToken: z.string().min(1, "Sessione di verifica mancante.").max(2000),
  name: z.string().trim().max(120).optional().default(""),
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

    const parsed = verifyOtpSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dati di verifica non validi.",
        },
        { status: 400 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);
    const code = parsed.data.code;
    const challengeToken = parsed.data.challengeToken;
    const rawName = parsed.data.name;

    const phoneCheck = validatePhone(phone, true);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, error: phoneCheck.error },
        { status: 400 }
      );
    }

    const verified = verifyOtpChallenge(challengeToken, phone, code);
    if (!verified.ok) {
      return NextResponse.json(
        { success: false, error: verified.error },
        { status: 400 }
      );
    }

    let user = await prisma.user.findFirst({
      where: { phone },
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
      const nameCheck = validateName(rawName);
      if (!nameCheck.valid) {
        return NextResponse.json(
          {
            success: false,
            needsName: true,
            error:
              "Numero verificato: inserisci il tuo nome per completare il profilo.",
          },
          { status: 400 }
        );
      }

      const digitsOnly = phone.replace(/\D/g, "");
      const syntheticEmail = digitsOnly
        ? `phone_${digitsOnly}@pizzeria.local`
        : `phone_${crypto.randomBytes(6).toString("hex")}@pizzeria.local`;
      const randomSecret = crypto.randomBytes(16).toString("hex");

      user = await prisma.user.create({
        data: {
          name: rawName,
          email: syntheticEmail,
          passwordHash: hashPassword(randomSecret),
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
    }

    const isProduction = process.env.NODE_ENV === "production";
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
          error: "Esiste già un account associato a questi dati.",
          field: "email",
        },
        { status: 409 }
      );
    }
    console.error("Errore POST /api/auth/phone/verify-otp:", error);
    return NextResponse.json(
      { success: false, error: "Errore verifica telefono" },
      { status: 500 }
    );
  }
}