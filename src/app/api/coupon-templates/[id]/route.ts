// src/app/api/coupon-templates/[id]/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { requireApiRole } from "../../../../lib/auth";

const templateIdSchema = z
  .string()
  .trim()
  .min(1, "ID non valido")
  .max(120, "ID non valido");

const patchTemplateSchema = z.object({
  isActive: z.boolean().optional(),
  title: z
    .string()
    .trim()
    .min(1, "Il titolo non può essere vuoto")
    .max(150, "Il titolo è troppo lungo")
    .optional(),
});

function serializeTemplate(c: any) {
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const parsedId = templateIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: "ID non valido" },
        { status: 400 }
      );
    }

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400 }
      );
    }

    const parsedBody = patchTemplateSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedBody.error.issues[0]?.message || "Dati non validi",
        },
        { status: 400 }
      );
    }

    const dataToUpdate: Record<string, unknown> = {};
    if (typeof parsedBody.data.isActive === "boolean") {
      dataToUpdate.isActive = parsedBody.data.isActive;
    }
    if (typeof parsedBody.data.title === "string") {
      dataToUpdate.title = parsedBody.data.title;
    }

    const updated = await prisma.couponTemplate.update({
      where: { id: parsedId.data },
      data: dataToUpdate,
    });

    return NextResponse.json({
      success: true,
      data: serializeTemplate(updated),
    });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Template coupon non trovato" },
        { status: 404 }
      );
    }
    console.error("Errore PATCH /api/coupon-templates/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Errore nell'aggiornamento del coupon" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const parsedId = templateIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: "ID non valido" },
        { status: 400 }
      );
    }

    await prisma.couponTemplate.delete({
      where: { id: parsedId.data },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Template coupon non trovato" },
        { status: 404 }
      );
    }
    if (error?.code === "P2003") {
      return NextResponse.json(
        {
          success: false,
          error: "Impossibile eliminare il template: esistono coupon collegati",
        },
        { status: 409 }
      );
    }
    console.error("Errore DELETE /api/coupon-templates/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Errore nell'eliminazione del coupon" },
      { status: 500 }
    );
  }
}