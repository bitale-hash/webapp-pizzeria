// src/app/api/auth/check-email/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { normalizeEmail, validateEmail } from "../../../../lib/validation";

const checkEmailSchema = z.object({
  email: z.string().trim().min(1, "Inserisci un indirizzo email.").max(150),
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

    const parsed = checkEmailSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Email non valida.",
        },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const check = validateEmail(email);
    if (!check.valid) {
      return NextResponse.json(
        { success: false, error: check.error },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true },
    });

    return NextResponse.json({
      success: true,
      exists: Boolean(user),
      name: user?.name ?? null,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Errore controllo email" },
      { status: 500 }
    );
  }
}