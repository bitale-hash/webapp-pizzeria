// src/app/api/coupon-templates/[id]/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";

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

function parseTemplateId(rawId: string): string | null {
  if (typeof rawId !== "string") return null;
  const trimmed = rawId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const templateId = parseTemplateId(id);

    if (!templateId) {
      return NextResponse.json({ success: false, error: "ID non valido" }, { status: 400 });
    }

    const body = await request.json();
    const updated = await prisma.couponTemplate.update({
      where: { id: templateId },
      data: {
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        ...(typeof body.title === "string" ? { title: body.title.trim() } : {}),
      },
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
    return NextResponse.json(
      { success: false, error: error?.message || "Errore nell'aggiornamento del coupon" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const templateId = parseTemplateId(id);

    if (!templateId) {
      return NextResponse.json({ success: false, error: "ID non valido" }, { status: 400 });
    }

    await prisma.couponTemplate.delete({
      where: { id: templateId },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Template coupon non trovato" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: error?.message || "Errore nell'eliminazione del coupon" },
      { status: 500 }
    );
  }
}