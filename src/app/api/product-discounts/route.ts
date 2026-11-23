//src/app/api/product-discounts/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";  

function serializeDiscount(d: any) {
  return {
    id: String(d.id),
    name: d.name,
    discountPercent: d.discountPercent,
    targetType: d.targetType,
    targetIds: Array.isArray(d.targetIds) ? d.targetIds : [],
    daysOfWeek: Array.isArray(d.daysOfWeek) ? d.daysOfWeek : [],
    timeFrom: d.timeFrom ?? null,
    timeTo: d.timeTo ?? null,
    validFrom: d.validFrom ? new Date(d.validFrom).toISOString().slice(0, 10) : null,
    validTo: d.validTo ? new Date(d.validTo).toISOString().slice(0, 10) : null,
    bannerText: d.bannerText ?? null,
    isActive: Boolean(d.isActive),
  };
}

export async function GET() {
  try {
    const list = await prisma.productDiscount.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ success: true, data: list.map(serializeDiscount) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const discountPercent = Number(body.discountPercent);
    const targetType = body.targetType as "ALL" | "CATEGORY" | "PRODUCT";

    if (!name || !Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 90) {
      return NextResponse.json({ success: false, error: "Dati sconto non validi" }, { status: 400 });
    }

    const targetIds =
      targetType === "ALL"
        ? []
        : Array.isArray(body.targetIds)
        ? body.targetIds.map(String).filter(Boolean)
        : [];

    if (targetType !== "ALL" && targetIds.length === 0) {
      return NextResponse.json(
        { success: false, error: "Seleziona almeno una categoria o un prodotto" },
        { status: 400 }
      );
    }

    const created = await prisma.productDiscount.create({
      data: {
        name,
        discountPercent: Math.round(discountPercent),
        targetType,
        targetIds,
        daysOfWeek: Array.isArray(body.daysOfWeek) ? body.daysOfWeek.map(Number) : [],
        timeFrom: body.timeFrom ?? null,
        timeTo: body.timeTo ?? null,
        validFrom: body.validFrom ? new Date(body.validFrom) : null,
        validTo: body.validTo ? new Date(body.validTo) : null,
        bannerText: body.bannerText ? String(body.bannerText).trim() : null,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      },
    });

    return NextResponse.json({ success: true, data: serializeDiscount(created) }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}