//api/admin/staff/route 


import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { hashPassword, requireApiRole, STAFF_ROLES } from "../../../../lib/auth";
import { UserRole } from "../../../../types";

function normalizePhone(val: string | null | undefined): string | null {
  if (!val) return null;
  const cleaned = val.trim().replace(/[\s()-]/g, "");
  return cleaned.length > 0 ? cleaned : null;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

const createStaffSchema = z.object({
  name: z.string().trim().min(1, "Il nome è obbligatorio").max(100, "Nome troppo lungo"),
  email: z.string().trim().toLowerCase().email("Email non valida").max(150),
  password: z
    .string()
    .min(8, "La password deve avere almeno 8 caratteri")
    .max(128, "Password troppo lunga"),
  phone: z
    .string()
    .trim()
    .max(30, "Numero di telefono troppo lungo")
    .optional()
    .nullable()
    .transform((val) => normalizePhone(val)),
  role: z
    .string()
    .refine((val): val is UserRole => STAFF_ROLES.includes(val as UserRole), {
      message: "Ruolo non valido",
    }),
});

export async function GET() {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const staff = await prisma.user.findMany({
      where: { role: { in: STAFF_ROLES } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, staff });
  } catch (err) {
    console.error("Errore GET /api/admin/staff:", err);
    return NextResponse.json(
      { success: false, error: "Errore caricamento staff" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const rawBody = await req.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400 }
      );
    }

    const parsed = createStaffSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dati profilo non validi",
        },
        { status: 400 }
      );
    }

    const { name, email, password, phone, role } = parsed.data;

    const existingEmail = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingEmail) {
      return NextResponse.json(
        { success: false, error: "Email già registrata", field: "email" },
        { status: 409 }
      );
    }

    if (phone) {
      const existingPhone = await prisma.user.findFirst({
        where: { phone },
        select: { id: true },
      });
      if (existingPhone) {
        return NextResponse.json(
          {
            success: false,
            error: "Numero di telefono già associato a un altro profilo",
            field: "phone",
          },
          { status: 409 }
        );
      }
    }

    const created = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
        role,
        phone,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, member: created }, { status: 201 });
  } catch (err: any) {
    if (err?.code === "P2002") {
      const target = String(err?.meta?.target ?? "").toLowerCase();
      if (target.includes("phone")) {
        return NextResponse.json(
          {
            success: false,
            error: "Numero di telefono già associato a un altro profilo",
            field: "phone",
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { success: false, error: "Email già registrata", field: "email" },
        { status: 409 }
      );
    }
    if (err?.code === "P2003") {
      return NextResponse.json(
        { success: false, error: "Dati collegati non validi" },
        { status: 409 }
      );
    }
    console.error("Errore POST /api/admin/staff:", err);
    return NextResponse.json(
      { success: false, error: "Errore creazione profilo" },
      { status: 500 }
    );
  }
}