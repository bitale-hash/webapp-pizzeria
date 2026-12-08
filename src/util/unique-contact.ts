//util/unique-contact
import { NextResponse } from "next/server";
import { prisma } from "../lib/prisma";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Normalizza un numero di telefono verso il formato canonico italiano (+39...)
 * quando il numero è locale o prefissato con 0039/+39.
 * Altri prefissi internazionali (es. +41..., +49...) vengono mantenuti con il loro +.
 */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;

  let cleaned = phone.trim().replace(/[\s().-]/g, "");
  if (!cleaned) return null;

  if (cleaned.startsWith("00")) {
    cleaned = `+${cleaned.slice(2)}`;
  }

  if (cleaned.startsWith("+")) {
    // Mantiene '+' solo all'inizio e rimuove eventuali caratteri non numerici residui
    cleaned = `+${cleaned.slice(1).replace(/\D/g, "")}`;
    return cleaned.length > 1 ? cleaned : null;
  }

  const digitsOnly = cleaned.replace(/\D/g, "");
  if (!digitsOnly) return null;

  // Se inizia già con 39 ed ha lunghezza compatibile con +39 + numero (es. 393331234567)
  if (digitsOnly.startsWith("39") && digitsOnly.length >= 11) {
    return `+${digitsOnly}`;
  }

  // Numero italiano standard (cellulare o fisso) senza prefisso internazionale
  return `+39${digitsOnly}`;
}

/**
 * Restituisce le varianti equivalenti per intercettare eventuali record già presenti
 * a DB salvati in formati diversi (es. "+393331234567", "3331234567", "00393331234567").
 */
export function getPhoneLookupVariants(phone: string | null | undefined): string[] {
  const normalized = normalizePhone(phone);
  if (!normalized) return [];

  const variants = new Set<string>([normalized]);

  if (normalized.startsWith("+39")) {
    const localNumber = normalized.slice(3);
    if (localNumber) {
      variants.add(localNumber);
      variants.add(`39${localNumber}`);
      variants.add(`0039${localNumber}`);
    }
  }

  return Array.from(variants);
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
  const phoneVariants = getPhoneLookupVariants(params.phone);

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

  if (phoneVariants.length > 0) {
    const existingPhone = await prisma.user.findFirst({
      where: {
        phone: { in: phoneVariants },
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