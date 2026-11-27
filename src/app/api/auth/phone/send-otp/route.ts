// src/app/api/auth/phone/send-otp/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { normalizePhone, validatePhone } from "../../../../../lib/validation";
import { generateOtpCode, signOtpChallenge } from "../../../../../lib/otp";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = normalizePhone(String(body.phone ?? ""));

    const check = validatePhone(phone, true);
    if (!check.valid) {
      return NextResponse.json(
        { success: false, error: check.error },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findFirst({
      where: { phone },
      select: { id: true, name: true },
    });

    const code = generateOtpCode();
    const challengeToken = signOtpChallenge(phone, code);

    // [SVILUPPO] In produzione invierai l'SMS tramite un provider (es. Twilio) e non restituirai devCode
    const isDev = process.env.NODE_ENV !== "production";

    return NextResponse.json({
      success: true,
      phone,
      isNewUser: !existing,
      challengeToken,
      ...(isDev ? { devCode: code } : {}),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Errore invio codice SMS" },
      { status: 500 }
    );
  }
}