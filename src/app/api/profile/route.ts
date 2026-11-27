// src/app/api/profile/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { getSessionUserId } from "../../../lib/auth";
import {
  normalizeEmail,
  normalizePhone,
  validateEmail,
  validateName,
  validatePhone,
} from "../../../lib/validation";

const profileSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  phone: true,
  points: true,
  lastOrderAt: true,
  createdAt: true,
  coupons: {
    orderBy: { createdAt: "desc" as const },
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
};

function normalizeId(raw: unknown): string | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const trimmed = String(raw).trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function resolveTargetUser(request: Request) {
  // 1. Fonte principale: cookie di sessione firmato ("pizzeria_session")
  const rawSessionId = await getSessionUserId();
  const sessionUserId = normalizeId(rawSessionId);
  if (sessionUserId) {
    return prisma.user.findUnique({
      where: { id: sessionUserId },
      select: profileSelect,
    });
  }

  // 2. [SVILUPPO] Fallback via query/header/cookie test
  const { searchParams } = new URL(request.url);
  const queryUserId = searchParams.get("userId");
  const headerUserId = request.headers.get("x-user-id");
  const cookieHeader = request.headers.get("cookie") || "";

  const cookieMatch = cookieHeader.match(/(?:userId|session_user_id)=([^;]+)/i);
  const rawId = normalizeId(
    queryUserId || headerUserId || (cookieMatch ? decodeURIComponent(cookieMatch[1]) : null)
  );

  if (rawId) {
    return prisma.user.findUnique({
      where: { id: rawId },
      select: profileSelect,
    });
  }

  // 3. [SVILUPPO] Fallback se non c'è alcuna sessione attiva: primo utente "cliente"
  return prisma.user.findFirst({
    where: { role: "cliente" },
    orderBy: { createdAt: "asc" },
    select: profileSelect,
  });
}

function serializeProfile(user: NonNullable<Awaited<ReturnType<typeof resolveTargetUser>>>) {
  return {
    ...user,
    coupons: user.coupons.map((c) => ({
      ...c,
      discountAmount: Number(c.discountAmount),
      minOrderAmount: Number(c.minOrderAmount),
    })),
  };
}

export async function GET(request: Request) {
  try {
    const user = await resolveTargetUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Utente profilo non trovato" },
        { status: 404 }
      );
    }

    const rawRewardTemplates = await prisma.couponTemplate.findMany({
      where: {
        source: "REWARD_STORE",
        isActive: true,
        pointsCost: { not: null },
      },
      orderBy: { pointsCost: "asc" },
    });

    const rewardStoreTemplates = rawRewardTemplates.map((tpl) => ({
      id: String(tpl.id),
      title: tpl.title,
      description: tpl.description ?? null,
      discountAmount: Number(tpl.discountAmount),
      minOrderAmount: Number(tpl.minOrderAmount ?? 0),
      validityDays: Number(tpl.validityDays ?? 14),
      source: tpl.source,
      pointsCost: tpl.pointsCost ?? 0,
      isActive: Boolean(tpl.isActive),
    }));

    return NextResponse.json({
      success: true,
      data: {
        ...serializeProfile(user),
        rewardStoreTemplates,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Errore nel recupero del profilo" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const sessionUserId = normalizeId(await getSessionUserId());
    const currentUser = await resolveTargetUser(request);

    // [SVILUPPO] Se c'è sessionUserId usiamo quello; in sviluppo resta il fallback da body/currentUser
    const targetId = sessionUserId ?? normalizeId(body?.userId) ?? currentUser?.id ?? null;

    if (!targetId) {
      return NextResponse.json(
        { success: false, error: "Utente non trovato per l'aggiornamento" },
        { status: 404 }
      );
    }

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
      where: { id: targetId },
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
        { success: false, error: "Utente non trovato" },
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