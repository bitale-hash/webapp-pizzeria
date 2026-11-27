import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getSessionUserId } from "../../../../lib/auth";

export async function GET() {
  try {
    const userId = await getSessionUserId();

    if (!userId) {
      return NextResponse.json({ success: true, user: null });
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
      },
    });

    return NextResponse.json({ success: true, user: user ?? null });
  } catch {
    return NextResponse.json({ success: true, user: null });
  }
}