// src/app/api/auth/phone/verify-otp/route.ts
import { NextResponse } from "next/server";
import crypto from "crypto";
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

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = normalizePhone(String(body.phone ?? ""));
    const code = String(body.code ?? "").trim();
    const challengeToken = String(body.challengeToken ?? "");
    const rawName = String(body.name ?? "").trim();

    const phoneCheck = validatePhone(phone, true);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, error: phoneCheck.error },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { success: false, error: "Inserisci il codice OTP a 6 cifre." },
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

      const syntheticEmail = `phone_${phone.replace(/\D/g, "")}@pizzeria.local`;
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

    const response = NextResponse.json({ success: true, user });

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
      { success: false, error: error?.message || "Errore verifica telefono" },
      { status: 500 }
    );
  }
}

/*⚠️ Cosa è solo per la fase di sviluppo
In send-otp/route.ts, la restituzione di devCode serve solo in sviluppo per provare l'OTP in locale senza un gateway SMS reale; in produzione va rimosso e collegato un servizio SMS.

maxAge a 30 giorni sui cookie di sessione è comodo in sviluppo. */