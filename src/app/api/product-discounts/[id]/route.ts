// src/app/api/product-discounts/[id]/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const discountId = id?.trim();
    if (!discountId) {
      return NextResponse.json({ success: false, error: "ID non valido" }, { status: 400 });
    }

    const body = await request.json();
    const updated = await prisma.productDiscount.update({
      where: { id: discountId },
      data: {
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        ...(typeof body.name === "string" ? { name: body.name.trim() } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      data: { ...updated, id: String(updated.id) },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const discountId = id?.trim();
    if (!discountId) {
      return NextResponse.json({ success: false, error: "ID non valido" }, { status: 400 });
    }

    await prisma.productDiscount.delete({
      where: { id: discountId },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}