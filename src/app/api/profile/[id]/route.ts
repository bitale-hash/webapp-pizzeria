// src/app/api/profile/[id]/route.ts
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { getSessionUserId, requireApiRole } from "../../../../lib/auth";
import {
  normalizeEmail,
  normalizePhone,
  validateEmail,
  validateName,
  validatePhone,
} from "../../../../lib/validation";

const profileIdSchema = z
  .string()
  .trim()
  .min(1, "ID profilo non valido")
  .max(128, "ID profilo non valido")
  .refine(
    (val) => !val.includes("/") && !val.includes("\\") && !val.includes(".."),
    "ID profilo non valido"
  );

const patchProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .optional()
    .superRefine((val, ctx) => {
      if (val === undefined) return;
      const check = validateName(val);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error || "Nome non valido",
        });
      }
    }),
  phone: z
    .union([z.string(), z.null()])
    .optional()
    .superRefine((val, ctx) => {
      if (val === undefined) return;
      const normalized = normalizePhone(val ?? "");
      const check = validatePhone(normalized, false);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error || "Numero di telefono non valido",
        });
      }
    }),
  email: z
    .string()
    .trim()
    .optional()
    .superRefine((val, ctx) => {
      if (val === undefined) return;
      const normalized = normalizeEmail(val);
      const check = validateEmail(normalized);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error || "Email non valida",
        });
      }
    }),
});

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function getPrismaErrorInfo(err: unknown): {
  code?: string;
  target?: string;
} {
  if (typeof err !== "object" || err === null) return {};
  const record = err as { code?: unknown; meta?: { target?: unknown } };
  return {
    code: typeof record.code === "string" ? record.code : undefined,
    target:
      record.meta?.target !== undefined
        ? String(record.meta.target).toLowerCase()
        : undefined,
  };
}

async function authorizeProfileAccess(targetUserId: string) {
  const { errorResponse } = await requireApiRole(["cliente", "admin"]);
  if (errorResponse) {
    return { allowed: false as const, response: errorResponse };
  }

  const sessionUserId = await getSessionUserId();
  if (!sessionUserId || typeof sessionUserId !== "string") {
    return {
      allowed: false as const,
      response: NextResponse.json(
        { success: false, error: "Non autenticato" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  if (sessionUserId !== targetUserId) {
    const actor = await prisma.user.findUnique({
      where: { id: sessionUserId },
      select: { role: true },
    });

    if (actor?.role !== "admin") {
      return {
        allowed: false as const,
        response: NextResponse.json(
          { success: false, error: "Accesso negato a questo profilo" },
          { status: 403, headers: { "Cache-Control": "no-store" } }
        ),
      };
    }
  }

  return { allowed: true as const };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const { id } = await context.params;
    const parsedId = profileIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || "ID profilo non valido",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const userId = parsedId.data;
    const auth = await authorizeProfileAccess(userId);
    if (!auth.allowed) return auth.response;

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
        { status: 404, headers: noStoreHeaders }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          ...user,
          coupons: user.coupons.map((c) => ({
            ...c,
            discountAmount: Number(c.discountAmount),
            minOrderAmount: Number(c.minOrderAmount),
          })),
        },
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error("Errore GET /api/profile/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Errore nel recupero del profilo" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const { id } = await context.params;
    const parsedId = profileIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || "ID profilo non valido",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const userId = parsedId.data;
    const auth = await authorizeProfileAccess(userId);
    if (!auth.allowed) return auth.response;

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsedBody = patchProfileSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedBody.error.issues[0]?.message || "Dati profilo non validi",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const updateData: {
      name?: string;
      phone?: string | null;
      email?: string;
    } = {};

    if (parsedBody.data.name !== undefined) {
      updateData.name = parsedBody.data.name.trim();
    }

    if (parsedBody.data.phone !== undefined) {
      const normalizedPhone = normalizePhone(parsedBody.data.phone ?? "");
      updateData.phone = normalizedPhone || null;
    }

    if (parsedBody.data.email !== undefined) {
      updateData.email = normalizeEmail(parsedBody.data.email);
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: "Nessun campo valido da aggiornare" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    if (updateData.email !== undefined) {
      const existingEmail = await prisma.user.findFirst({
        where: {
          email: { equals: updateData.email, mode: "insensitive" },
          id: { not: userId },
        },
        select: { id: true },
      });
      if (existingEmail) {
        return NextResponse.json(
          {
            success: false,
            error: "Questa email è già associata a un altro account",
            field: "email",
          },
          { status: 409, headers: noStoreHeaders }
        );
      }
    }

    if (updateData.phone !== undefined && updateData.phone !== null) {
      const existingPhone = await prisma.user.findFirst({
        where: {
          phone: updateData.phone,
          id: { not: userId },
        },
        select: { id: true },
      });
      if (existingPhone) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Questo numero di telefono è già associato a un altro account",
            field: "phone",
          },
          { status: 409, headers: noStoreHeaders }
        );
      }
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

    revalidatePath("/profilo");
    revalidatePath("/admin/users");

    return NextResponse.json(
      { success: true, data: updated },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const { code, target } = getPrismaErrorInfo(error);
    if (code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Profilo non trovato" },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === "P2002") {
      if (target?.includes("phone")) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Questo numero di telefono è già associato a un altro account",
            field: "phone",
          },
          { status: 409, headers: noStoreHeaders }
        );
      }
      return NextResponse.json(
        {
          success: false,
          error: "Questa email è già associata a un altro account",
          field: "email",
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error("Errore PATCH /api/profile/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Errore nell'aggiornamento del profilo" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}