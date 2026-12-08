// src/app/api/owner-profile/route

import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const profile = await prisma.ownerProfile.findFirst({
      orderBy: { createdAt: "asc" },
      select: {
        businessName: true,
        vatNumber: true,
        fiscalCode: true,
        address: true,
        city: true,
        postalCode: true,
        province: true,
        phone: true,
        email: true,
        pec: true,
        sdiCode: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        profile: profile ?? null,
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error("Errore lettura dati fiscali pubblici:", error);
    return NextResponse.json(
      { success: false, error: "Errore caricamento dati societari." },
      { status: 500, headers: noStoreHeaders }
    );
  }
}