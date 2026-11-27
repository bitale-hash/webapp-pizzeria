// src/app/api/profile/[id]/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import {
  normalizeEmail,
  normalizePhone,
  validateEmail,
  validateName,
  validatePhone,
} from "../../../../lib/validation";

function parseProfileId(rawId: string): string | null {
  if (typeof rawId !== "string") return null;
  const trimmed = rawId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = parseProfileId(id);

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "ID profilo non valido" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        points: true,
        lastOrderAt: true,
        createdAt: true,
        coupons: {
          orderBy: { createdAt: "desc" },
          include: {
            couponTemplate: {
              select: {
                id: true,
                title: true,
                description: true,
                source: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Profilo non trovato" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ...user,
        coupons: user.coupons.map((c) => ({
          ...c,
          discountAmount: Number(c.discountAmount),
          minOrderAmount: Number(c.minOrderAmount),
        })),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Errore nel recupero del profilo" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = parseProfileId(id);

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "ID profilo non valido" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const updateData: {
      name?: string;
      phone?: string | null;
      email?: string;
    } = {};

    if (typeof body.name === "string") {
      const trimmedName = body.name.trim();
      const nameCheck = validateName(trimmedName);
      if (!nameCheck.valid) {
        return NextResponse.json(
          { success: false, error: nameCheck.error },
          { status: 400 }
        );
      }
      updateData.name = trimmedName;
    }

    if (body.phone !== undefined) {
      const normalizedPhone = normalizePhone(String(body.phone ?? ""));
      const phoneCheck = validatePhone(normalizedPhone, false);
      if (!phoneCheck.valid) {
        return NextResponse.json(
          { success: false, error: phoneCheck.error },
          { status: 400 }
        );
      }
      updateData.phone = normalizedPhone || null;
    }

    if (typeof body.email === "string") {
      const normalizedEmail = normalizeEmail(body.email);
      const emailCheck = validateEmail(normalizedEmail);
      if (!emailCheck.valid) {
        return NextResponse.json(
          { success: false, error: emailCheck.error },
          { status: 400 }
        );
      }
      updateData.email = normalizedEmail;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: "Nessun campo valido da aggiornare" },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        points: true,
        lastOrderAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Profilo non trovato" },
        { status: 404 }
      );
    }
    if (error?.code === "P2002") {
      return NextResponse.json(
        { success: false, error: "Questa email è già associata a un altro account" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { success: false, error: error?.message || "Errore nell'aggiornamento del profilo" },
      { status: 500 }
    );
  }
}