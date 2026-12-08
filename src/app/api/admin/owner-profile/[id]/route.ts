//api/admin/owner-profile/[id]/route
 

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../lib/prisma";
import { requireApiRole } from "../../../../../lib/auth";

export const dynamic = "force-dynamic";

const MAX_PROFILE_ID_LENGTH = 128;

const emptyToNull = (val: unknown) => {
  if (typeof val !== "string") return val;
  const trimmed = val.trim();
  return trimmed === "" ? null : trimmed;
};

const updateOwnerProfileSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(1, "Il nome del proprietario è obbligatorio")
      .max(100, "Nome troppo lungo")
      .optional(),
    lastName: z
      .string()
      .trim()
      .min(1, "Il cognome del proprietario è obbligatorio")
      .max(100, "Cognome troppo lungo")
      .optional(),
    businessName: z
      .string()
      .trim()
      .min(1, "La ragione sociale è obbligatoria")
      .max(150, "Ragione sociale troppo lunga")
      .optional(),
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
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Nessun campo da aggiornare",
  });

type RouteContext = {
  params: Promise<{ id: string }>;
};

function normalizeProfileId(rawId?: string): string | null {
  const cleanId = rawId?.trim();
  if (!cleanId || cleanId.length > MAX_PROFILE_ID_LENGTH) {
    return null;
  }
  return cleanId;
}

async function parseJsonBody(req: NextRequest) {
  const rawBody = await req.json().catch(() => null);
  if (!rawBody || typeof rawBody !== "object") {
    return null;
  }
  return rawBody;
}

// GET: recupera un singolo profilo proprietario per ID
export async function GET(_req: NextRequest, context: RouteContext) {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const cleanId = normalizeProfileId(id);

    if (!cleanId) {
      return NextResponse.json(
        { success: false, error: "ID profilo non valido" },
        { status: 400 }
      );
    }

    const profile = await prisma.ownerProfile.findUnique({
      where: { id: cleanId },
    });

    if (!profile) {
      return NextResponse.json(
        { success: false, error: "Profilo proprietario non trovato" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, profile });
  } catch (error) {
    console.error("Errore GET /api/admin/owner-profile/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Errore caricamento profilo proprietario" },
      { status: 500 }
    );
  }
}

// PATCH: aggiorna uno o più campi di uno specifico profilo per ID
export async function PATCH(req: NextRequest, context: RouteContext) {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const cleanId = normalizeProfileId(id);

    if (!cleanId) {
      return NextResponse.json(
        { success: false, error: "ID profilo non valido" },
        { status: 400 }
      );
    }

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

    const existing = await prisma.ownerProfile.findUnique({
      where: { id: cleanId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Profilo proprietario non trovato" },
        { status: 404 }
      );
    }

    const profile = await prisma.ownerProfile.update({
      where: { id: cleanId },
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
    console.error("Errore PATCH /api/admin/owner-profile/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Errore aggiornamento profilo proprietario" },
      { status: 500 }
    );
  }
}

// DELETE: elimina uno specifico profilo per ID
export async function DELETE(_req: NextRequest, context: RouteContext) {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const cleanId = normalizeProfileId(id);

    if (!cleanId) {
      return NextResponse.json(
        { success: false, error: "ID profilo non valido" },
        { status: 400 }
      );
    }

    const existing = await prisma.ownerProfile.findUnique({
      where: { id: cleanId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Profilo proprietario non trovato" },
        { status: 404 }
      );
    }

    await prisma.ownerProfile.delete({
      where: { id: cleanId },
    });

    return NextResponse.json({ success: true, deletedId: cleanId });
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
    console.error("Errore DELETE /api/admin/owner-profile/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Errore eliminazione profilo proprietario" },
      { status: 500 }
    );
  }
}