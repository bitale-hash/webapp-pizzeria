// src/app/api/auth/check-email/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { normalizeEmail, validateEmail } from "../../../../lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = normalizeEmail(String(body.email ?? ""));

    const check = validateEmail(email);
    if (!check.valid) {
      return NextResponse.json(
        { success: false, error: check.error },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true },
    });

    return NextResponse.json({
      success: true,
      exists: Boolean(user),
      name: user?.name ?? null,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Errore controllo email" },
      { status: 500 }
    );
  }
}