import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

export async function GET() {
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

    return NextResponse.json({
      success: true,
      profile: profile ?? null,
    });
  } catch (err) {
    console.error("Errore lettura dati fiscali pubblici:", err);
    return NextResponse.json(
      { success: false, error: "Errore caricamento dati societari." },
      { status: 500 }
    );
  }
}