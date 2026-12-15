// src/app/api/auth/forgot-password/route.ts
import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { normalizeEmail, validateEmail } from "../../../../lib/validation";
import { sendPasswordResetEmail } from "../../../../lib/mailer";

const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, "Inserisci l'indirizzo email.").max(150),
});

const GENERIC_SUCCESS_MESSAGE =
  "Se l'indirizzo email è registrato, riceverai a breve un link per reimpostare la password.";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minuti

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function buildResetUrl(rawToken: string): string {
  const baseUrl =
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  return `${normalizedBase}/reset-password?token=${encodeURIComponent(rawToken)}`;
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

    const parsed = forgotPasswordSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Inserisci un'email valida.",
        },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return NextResponse.json(
        { success: false, error: emailCheck.error },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true, name: true, email: true },
    });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashResetToken(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetPasswordTokenHash: tokenHash,
          resetPasswordExpiresAt: expiresAt,
        },
      });

      const resetUrl = buildResetUrl(rawToken);
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
      });
    }

    return NextResponse.json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
    });
  } catch (error: unknown) {
    console.error("Errore durante forgot-password:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore interno durante la richiesta di recupero password.",
      },
      { status: 500 }
    );
  }
}