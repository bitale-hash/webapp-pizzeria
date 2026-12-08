//api/admin/owner-profile/route 

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { requireApiRole } from "../../../../lib/auth";

export const dynamic = "force-dynamic";

const emptyToNull = (val: unknown) => {
  if (typeof val !== "string") return val;
  const trimmed = val.trim();
  return trimmed === "" ? null : trimmed;
};

const createOwnerProfileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "Il nome del proprietario è obbligatorio")
    .max(100, "Nome troppo lungo"),
  lastName: z
    .string()
    .trim()
    .min(1, "Il cognome del proprietario è obbligatorio")
    .max(100, "Cognome troppo lungo"),
  businessName: z
    .string()
    .trim()
    .min(1, "La ragione sociale è obbligatoria")
    .max(150, "Ragione sociale troppo lunga"),
  vatNumber: z.preprocess(
    emptyToNull,
    z.string().max(30, "Partita IVA troppo lunga").nullable().optional()
  ),
  fiscalCode: z.preprocess(
    emptyToNull,
    z.string().max(30, "Codice fiscale troppo lungo").nullable().optional()
  ),
  address: z.preprocess(
    emptyToNull,
    z.string().max(200, "Indirizzo troppo lungo").nullable().optional()
  ),
  city: z.preprocess(
    emptyToNull,
    z.string().max(100, "Città troppo lunga").nullable().optional()
  ),
  postalCode: z.preprocess(
    emptyToNull,
    z.string().max(15, "CAP troppo lungo").nullable().optional()
  ),
  province: z.preprocess(
    emptyToNull,
    z.string().max(10, "Provincia troppo lunga").nullable().optional()
  ),
  phone: z.preprocess(
    emptyToNull,
    z.string().max(30, "Telefono troppo lungo").nullable().optional()
  ),
  email: z.preprocess(
    emptyToNull,
    z.string().email("Email non valida").max(150).nullable().optional()
  ),
  pec: z.preprocess(
    emptyToNull,
    z.string().email("PEC non valida").max(150).nullable().optional()
  ),
  sdiCode: z.preprocess(
    emptyToNull,
    z.string().max(20, "Codice SDI troppo lungo").nullable().optional()
  ),
});

const updateOwnerProfileSchema = createOwnerProfileSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Nessun campo da aggiornare",
  });

async function parseJsonBody(req: NextRequest) {
  const rawBody = await req.json().catch(() => null);
  if (!rawBody || typeof rawBody !== "object") {
    return null;
  }
  return rawBody;
}

// GET: recupera il profilo proprietario / dati fiscali
export async function GET() {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const profile = await prisma.ownerProfile.findFirst({
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ success: true, profile: profile ?? null });
  } catch (error) {
    console.error("Errore GET /api/admin/owner-profile:", error);
    return NextResponse.json(
      { success: false, error: "Errore caricamento dati proprietario" },
      { status: 500 }
    );
  }
}

// POST: crea il profilo proprietario / dati fiscali
export async function POST(req: NextRequest) {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const rawBody = await parseJsonBody(req);
    if (!rawBody) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400 }
      );
    }

    const parsed = createOwnerProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dati proprietario non validi",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.ownerProfile.findFirst({
      orderBy: { createdAt: "asc" },
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: "Profilo proprietario già esistente. Usa PATCH per aggiornarlo.",
        },
        { status: 409 }
      );
    }

    const profile = await prisma.ownerProfile.create({
      data: {
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        businessName: parsed.data.businessName,
        vatNumber: parsed.data.vatNumber ?? null,
        fiscalCode: parsed.data.fiscalCode ?? null,
        address: parsed.data.address ?? null,
        city: parsed.data.city ?? null,
        postalCode: parsed.data.postalCode ?? null,
        province: parsed.data.province ?? null,
        phone: parsed.data.phone ?? null,
        email: parsed.data.email ?? null,
        pec: parsed.data.pec ?? null,
        sdiCode: parsed.data.sdiCode ?? null,
      },
    });

    return NextResponse.json({ success: true, profile }, { status: 201 });
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError?.code === "P2002") {
      return NextResponse.json(
        {
          success: false,
          error: "Profilo proprietario già esistente. Usa PATCH per aggiornarlo.",
        },
        { status: 409 }
      );
    }
    console.error("Errore POST /api/admin/owner-profile:", error);
    return NextResponse.json(
      { success: false, error: "Errore salvataggio dati proprietario" },
      { status: 500 }
    );
  }
}

// PATCH: modifica uno o più campi del profilo esistente
export async function PATCH(req: NextRequest) {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const rawBody = await parseJsonBody(req);
    if (!rawBody) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400 }
      );
    }

    const parsed = updateOwnerProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dati di aggiornamento non validi",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.ownerProfile.findFirst({
      orderBy: { createdAt: "asc" },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Profilo proprietario non trovato" },
        { status: 404 }
      );
    }

    const profile = await prisma.ownerProfile.update({
      where: { id: existing.id },
      data: parsed.data,
    });

    return NextResponse.json({ success: true, profile });
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Profilo proprietario non trovato" },
        { status: 404 }
      );
    }
    if (prismaError?.code === "P2003") {
      return NextResponse.json(
        { success: false, error: "Impossibile aggiornare il profilo: dati collegati non validi" },
        { status: 409 }
      );
    }
    console.error("Errore PATCH /api/admin/owner-profile:", error);
    return NextResponse.json(
      { success: false, error: "Errore aggiornamento dati proprietario" },
      { status: 500 }
    );
  }
}

// DELETE: elimina il profilo proprietario / dati fiscali
export async function DELETE() {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const existing = await prisma.ownerProfile.findFirst({
      orderBy: { createdAt: "asc" },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Profilo proprietario non trovato" },
        { status: 404 }
      );
    }

    await prisma.ownerProfile.delete({
      where: { id: existing.id },
    });

    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Profilo proprietario non trovato" },
        { status: 404 }
      );
    }
    if (prismaError?.code === "P2003") {
      return NextResponse.json(
        { success: false, error: "Impossibile eliminare il profilo: dati collegati presenti" },
        { status: 409 }
      );
    }
    console.error("Errore DELETE /api/admin/owner-profile:", error);
    return NextResponse.json(
      { success: false, error: "Errore eliminazione dati proprietario" },
      { status: 500 }
    );
  }
}