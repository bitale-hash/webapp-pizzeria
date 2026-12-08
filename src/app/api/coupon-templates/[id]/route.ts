// src/app/api/coupon-templates/[id]/route.ts
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { requireApiRole } from "../../../../lib/auth";

const templateIdSchema = z
  .string()
  .trim()
  .min(1, "ID non valido")
  .max(120, "ID non valido")
  .refine(
    (val) => !val.includes("/") && !val.includes("\\") && !val.includes(".."),
    "ID non valido"
  );

const patchTemplateSchema = z.object({
  isActive: z.boolean().optional(),
  title: z
    .string()
    .trim()
    .min(1, "Il titolo non può essere vuoto")
    .max(150, "Il titolo è troppo lungo")
    .optional(),
});

type CouponTemplateRecord = {
  id: string | number;
  title: string;
  description?: string | null;
  discountAmount: unknown;
  minOrderAmount?: unknown;
  validityDays?: unknown;
  source: string;
  pointsCost?: number | null;
  inactiveDays?: number | null;
  cooldownDays?: number | null;
  isActive: unknown;
};

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function getPrismaErrorCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

function serializeTemplate(c: CouponTemplateRecord) {
  return {
    id: String(c.id),
    title: c.title,
    description: c.description ?? null,
    discountAmount: Number(c.discountAmount),
    minOrderAmount: Number(c.minOrderAmount ?? 0),
    validityDays: Number(c.validityDays ?? 14),
    source: c.source,
    pointsCost: c.pointsCost ?? null,
    inactiveDays: c.inactiveDays ?? null,
    cooldownDays: c.cooldownDays ?? null,
    isActive: Boolean(c.isActive),
  };
}

function revalidateCouponPaths() {
  revalidatePath("/admin/coupons");
  revalidatePath("/admin/gestione-avanzata");
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const parsedId = templateIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: "ID non valido" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsedBody = patchTemplateSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedBody.error.issues[0]?.message || "Dati non validi",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const dataToUpdate: Record<string, unknown> = {};
    if (typeof parsedBody.data.isActive === "boolean") {
      dataToUpdate.isActive = parsedBody.data.isActive;
    }
    if (typeof parsedBody.data.title === "string") {
      dataToUpdate.title = parsedBody.data.title;
    }

    if (Object.keys(dataToUpdate).length === 0) {
      return NextResponse.json(
        { success: false, error: "Nessun dato da aggiornare" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const updated = await prisma.couponTemplate.update({
      where: { id: parsedId.data },
      data: dataToUpdate,
    });

    revalidateCouponPaths();

    return NextResponse.json(
      {
        success: true,
        data: serializeTemplate(updated),
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2025") {
      return NextResponse.json(
        { success: false, error: "Template coupon non trovato" },
        { status: 404, headers: noStoreHeaders }
      );
    }
    console.error("Errore PATCH /api/coupon-templates/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Errore nell'aggiornamento del coupon" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const parsedId = templateIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: "ID non valido" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    await prisma.couponTemplate.delete({
      where: { id: parsedId.data },
    });

    revalidateCouponPaths();

    return NextResponse.json({ success: true }, { headers: noStoreHeaders });
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Template coupon non trovato" },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === "P2003") {
      return NextResponse.json(
        {
          success: false,
          error:
            "Impossibile eliminare il template: esistono coupon collegati",
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error("Errore DELETE /api/coupon-templates/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Errore nell'eliminazione del coupon" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}