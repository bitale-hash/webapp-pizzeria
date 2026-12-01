import { NextResponse } from "next/server";
import { prisma } from "../lib/prisma";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.trim().replace(/[\s()-]/g, "");
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Controllo applicativo preventivo per duplicati su email e telefono.
 * Passa `excludeUserId` in caso di PATCH/aggiornamento profilo esistente.
 */
export async function checkDuplicateContact(params: {
  email?: string | null;
  phone?: string | null;
  excludeUserId?: string;
}): Promise<{ field: "email" | "phone"; message: string } | null> {
  const normalizedEmail = params.email ? normalizeEmail(params.email) : null;
  const normalizedPhone = normalizePhone(params.phone);

  if (normalizedEmail) {
    const existingEmail = await prisma.user.findFirst({
      where: {
        email: { equals: normalizedEmail, mode: "insensitive" },
        ...(params.excludeUserId ? { id: { not: params.excludeUserId } } : {}),
      },
      select: { id: true },
    });
    if (existingEmail) {
      return {
        field: "email",
        message: "Esiste già un profilo registrato con questa email.",
      };
    }
  }

  if (normalizedPhone) {
    const existingPhone = await prisma.user.findFirst({
      where: {
        phone: normalizedPhone,
        ...(params.excludeUserId ? { id: { not: params.excludeUserId } } : {}),
      },
      select: { id: true },
    });
    if (existingPhone) {
      return {
        field: "phone",
        message: "Questo numero di telefono è già associato a un altro profilo.",
      };
    }
  }

  return null;
}

/**
 * Traduce eventuali violazioni di vincolo unico Prisma (P2002) in risposta 409 leggibile.
 */
export function handlePrismaUniqueError(err: unknown): NextResponse | null {
  const prismaErr = err as { code?: string; meta?: { target?: string[] | string } };
  if (prismaErr?.code !== "P2002") return null;

  const targetRaw = prismaErr.meta?.target;
  const target = Array.isArray(targetRaw)
    ? targetRaw.join(",").toLowerCase()
    : String(targetRaw ?? "").toLowerCase();

  if (target.includes("phone")) {
    return NextResponse.json(
      {
        success: false,
        error: "Questo numero di telefono è già associato a un altro profilo.",
        field: "phone",
      },
      { status: 409 }
    );
  }

  if (target.includes("email")) {
    return NextResponse.json(
      {
        success: false,
        error: "Esiste già un profilo registrato con questa email.",
        field: "email",
      },
      { status: 409 }
    );
  }

  return NextResponse.json(
    {
      success: false,
      error: "Email o numero di telefono già in uso.",
    },
    { status: 409 }
  );
}