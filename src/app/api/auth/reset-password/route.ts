// src/app/api/auth/reset-password/route.ts
import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { hashPassword } from "../../../../lib/auth";
import { validatePassword } from "../../../../lib/validation";

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, "Token di recupero mancante.").max(256),
    newPassword: z.string().min(1, "Inserisci la nuova password.").max(128),
    confirmPassword: z.string().min(1, "Conferma la nuova password.").max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "La nuova password e la conferma non coincidono.",
    path: ["confirmPassword"],
  });

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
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

    const parsed = resetPasswordSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dati non validi.",
        },
        { status: 400 }
      );
    }

    const passCheck = validatePassword(parsed.data.newPassword);
    if (!passCheck.valid) {
      return NextResponse.json(
        {
          success: false,
          error: passCheck.error || "Password non valida.",
        },
        { status: 400 }
      );
    }

    const tokenHash = hashResetToken(parsed.data.token);
    const now = new Date();

    const user = await prisma.user.findFirst({
      where: {
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpiresAt: { gt: now },
      },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Il link di recupero non è valido o è scaduto.",
        },
        { status: 400 }
      );
    }

    const nextHash = hashPassword(parsed.data.newPassword);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: nextHash,
        resetPasswordTokenHash: null,
        resetPasswordExpiresAt: null,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Password reimpostata con successo. Ora puoi accedere.",
    });
  } catch (error: unknown) {
    console.error("Errore durante reset-password:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore interno durante il reset della password.",
      },
      { status: 500 }
    );
  }
}