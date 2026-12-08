//api/admin/staff/[id]/route 

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../lib/prisma";
import { hashPassword, requireApiRole, STAFF_ROLES } from "../../../../../lib/auth";
import { UserRole } from "../../../../../types";

const MAX_STAFF_ID_LENGTH = 128;

function normalizeId(rawId?: string): string | null {
  const cleanId = rawId?.trim();
  if (!cleanId || cleanId.length > MAX_STAFF_ID_LENGTH) {
    return null;
  }
  return cleanId;
}

function normalizePhone(val: string | null | undefined): string | null {
  if (!val) return null;
  const cleaned = val.trim().replace(/[\s()-]/g, "");
  return cleaned.length > 0 ? cleaned : null;
}

const patchStaffSchema = z.object({
  name: z.string().trim().min(1, "Il nome non può essere vuoto").max(100).optional(),
  email: z.string().trim().toLowerCase().email("Email non valida").max(150).optional(),
  phone: z
    .string()
    .trim()
    .max(30)
    .nullable()
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      return normalizePhone(val);
    }),
  role: z
    .string()
    .refine((val): val is UserRole => STAFF_ROLES.includes(val as UserRole), {
      message: "Ruolo non valido",
    })
    .optional(),
  password: z
    .string()
    .min(8, "La password deve avere almeno 8 caratteri")
    .max(128)
    .optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    const cleanId = normalizeId(id);
    if (!cleanId) {
      return NextResponse.json(
        { success: false, error: "ID membro non valido" },
        { status: 400 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400 }
      );
    }

    const parsed = patchStaffSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dati aggiornamento non validi",
        },
        { status: 400 }
      );
    }

    const { name, email, phone, role, password } = parsed.data;
    const data: Record<string, unknown> = {};

    if (name !== undefined) data.name = name;
    if (email !== undefined) data.email = email;
    if (phone !== undefined) data.phone = phone;
    if (role !== undefined) data.role = role;
    if (password !== undefined) data.passwordHash = hashPassword(password);

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { success: false, error: "Nessun campo da aggiornare" },
        { status: 400 }
      );
    }

    if (email !== undefined) {
      const existingEmail = await prisma.user.findFirst({
        where: {
          email,
          id: { not: cleanId },
        },
        select: { id: true },
      });
      if (existingEmail) {
        return NextResponse.json(
          {
            success: false,
            error: "Email già in uso da un altro account",
            field: "email",
          },
          { status: 409 }
        );
      }
    }

    if (phone !== undefined && phone !== null) {
      const existingPhone = await prisma.user.findFirst({
        where: {
          phone,
          id: { not: cleanId },
        },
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

    const updated = await prisma.user.update({
      where: { id: cleanId },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, member: updated });
  } catch (err: any) {
    if (err?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Membro dello staff non trovato" },
        { status: 404 }
      );
    }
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
        { success: false, error: "Email già in uso da un altro account", field: "email" },
        { status: 409 }
      );
    }
    console.error("Errore PATCH /api/admin/staff/[id]:", err);
    return NextResponse.json(
      { success: false, error: "Errore aggiornamento profilo" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    const cleanId = normalizeId(id);
    if (!cleanId) {
      return NextResponse.json(
        { success: false, error: "ID membro non valido" },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id: cleanId } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    if (err?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Membro dello staff non trovato" },
        { status: 404 }
      );
    }
    if (err?.code === "P2003") {
      return NextResponse.json(
        {
          success: false,
          error: "Impossibile eliminare il profilo: dati collegati presenti",
        },
        { status: 409 }
      );
    }
    console.error("Errore DELETE /api/admin/staff/[id]:", err);
    return NextResponse.json(
      { success: false, error: "Errore eliminazione profilo" },
      { status: 500 }
    );
  }
}