//api/auth/change-password/route 

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { hashPassword, requireApiRole, verifyPassword } from "../../../../lib/auth";

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Inserisci la password attuale.")
      .max(128, "Password attuale troppo lunga."),
    newPassword: z
      .string()
      .min(8, "La nuova password deve avere almeno 8 caratteri.")
      .max(128, "La nuova password è troppo lunga."),
    confirmPassword: z
      .string()
      .min(1, "Conferma la nuova password.")
      .max(128, "Conferma password troppo lunga."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "La nuova password e la conferma non coincidono.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "La nuova password deve essere diversa da quella attuale.",
    path: ["newPassword"],
  });

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiRole(["admin", "cliente"]);
    if (auth.errorResponse) {
      return auth.errorResponse;
    }

    if (!auth.user?.id) {
      return NextResponse.json(
        { success: false, error: "Sessione non trovata." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!isPlainRecord(body)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido." },
        { status: 400 }
      );
    }

    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Dati non validi.";
      return NextResponse.json(
        { success: false, error: firstIssue },
        { status: 400 }
      );
    }

    const { currentPassword, newPassword } = parsed.data;

    const dbUser = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        passwordHash: true,
      },
    });

    if (!dbUser) {
      return NextResponse.json(
        { success: false, error: "Utente non trovato." },
        { status: 404 }
      );
    }

    if (!dbUser.passwordHash) {
      return NextResponse.json(
        { success: false, error: "Account senza password locale impostata." },
        { status: 400 }
      );
    }

    const isCurrentValid = verifyPassword(currentPassword, dbUser.passwordHash);
    if (!isCurrentValid) {
      return NextResponse.json(
        { success: false, error: "La password attuale non è corretta." },
        { status: 400 }
      );
    }

    const nextHash = hashPassword(newPassword);

    await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        passwordHash: nextHash,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Password aggiornata con successo.",
    });
  } catch (err: any) {
    if (err?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Utente non trovato." },
        { status: 404 }
      );
    }
    console.error("Errore cambio password:", err);
    return NextResponse.json(
      { success: false, error: "Errore interno durante il cambio password." },
      { status: 500 }
    );
  }
}