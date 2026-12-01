// src/app/api/coupon-templates/route.ts
import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { requireApiRole } from "../../../lib/auth";

const createCouponTemplateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Il titolo del coupon è obbligatorio")
      .max(150, "Il titolo è troppo lungo"),
    description: z
      .string()
      .trim()
      .max(500, "La descrizione è troppo lunga")
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    discountAmount: z.coerce
      .number()
      .finite("Valore sconto non valido")
      .positive("Il valore dello sconto deve essere maggiore di zero")
      .max(10000, "Valore sconto fuori limite"),
    minOrderAmount: z.coerce
      .number()
      .finite("Importo minimo non valido")
      .min(0, "L'importo minimo non può essere negativo")
      .max(100000, "Importo minimo fuori limite")
      .optional()
      .default(0),
    validityDays: z.coerce
      .number()
      .int("I giorni di validità devono essere interi")
      .min(1, "La validità deve essere di almeno 1 giorno")
      .max(3650, "Validità troppo lunga")
      .optional()
      .default(14),
    source: z
      .enum(["REWARD_STORE", "RE_ENGAGEMENT", "PROMO"])
      .optional()
      .default("REWARD_STORE"),
    pointsCost: z.coerce
      .number()
      .int("Il costo in punti deve essere intero")
      .min(1, "Il costo in punti deve essere almeno 1")
      .max(1000000)
      .nullable()
      .optional(),
    inactiveDays: z.coerce
      .number()
      .int("I giorni di inattività devono essere interi")
      .min(1, "I giorni di inattività devono essere almeno 1")
      .max(3650)
      .nullable()
      .optional(),
    cooldownDays: z.coerce
      .number()
      .int("I giorni di cooldown devono essere interi")
      .min(0, "I giorni di cooldown non possono essere negativi")
      .max(3650)
      .nullable()
      .optional(),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.source === "REWARD_STORE" && data.pointsCost !== undefined && data.pointsCost !== null && data.pointsCost < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pointsCost"],
        message: "Il costo in punti deve essere almeno 1",
      });
    }
    if (data.source === "RE_ENGAGEMENT" && data.inactiveDays !== undefined && data.inactiveDays !== null && data.inactiveDays < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["inactiveDays"],
        message: "I giorni di inattività devono essere almeno 1",
      });
    }
  });

function serializeTemplate(c: any) {
  return {
    id: String(c.id),
    title: c.title,
    description: c.description ?? null,
    discountAmount: Number(c.discountAmount),
    minOrderAmount: Number(c.minOrderAmount ?? 0),
    validityDays: Number(c.validityDays ?? 14),
    source: c.source,
    pointsCost: c.pointsCost ?? null,
    inactiveDays: c.inactiveDays ?? null,
    cooldownDays: c.cooldownDays ?? null,
    isActive: Boolean(c.isActive),
  };
}

function generatePromoCode(index: number): string {
  const randomPart = crypto.randomBytes(4).toString("hex").toUpperCase();
  const suffix = String(index + 1).padStart(2, "0");
  return `PROMO-${randomPart}-${suffix}`;
}

export async function GET() {
  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const list = await prisma.couponTemplate.findMany({
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: list.map(serializeTemplate),
    });
  } catch (error) {
    console.error("Errore GET /api/coupon-templates:", error);
    return NextResponse.json(
      { success: false, error: "Errore nel caricamento dei coupon" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400 }
      );
    }

    const parsed = createCouponTemplateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dati coupon non validi",
        },
        { status: 400 }
      );
    }

    const {
      title,
      description,
      discountAmount,
      minOrderAmount,
      validityDays,
      source,
      pointsCost,
      inactiveDays,
      cooldownDays,
      isActive,
    } = parsed.data;

    const { created, assignedCount } = await prisma.$transaction(async (tx) => {
      const template = await tx.couponTemplate.create({
        data: {
          title,
          description,
          discountAmount,
          minOrderAmount,
          validityDays,
          source,
          pointsCost: source === "REWARD_STORE" ? (pointsCost ?? 250) : null,
          inactiveDays: source === "RE_ENGAGEMENT" ? (inactiveDays ?? 30) : null,
          cooldownDays: source === "RE_ENGAGEMENT" ? (cooldownDays ?? 90) : null,
          isActive,
        },
      });

      let count = 0;

      if (template.source === "PROMO" && template.isActive) {
        const clients = await tx.user.findMany({
          where: { role: "cliente" },
          select: { id: true },
        });

        if (clients.length > 0) {
          const expiresAt = new Date(
            Date.now() + Math.max(1, template.validityDays) * 24 * 60 * 60 * 1000
          );

          await tx.userCoupon.createMany({
            data: clients.map((client, index) => ({
              userId: client.id,
              couponTemplateId: template.id,
              code: generatePromoCode(index),
              discountAmount: template.discountAmount,
              minOrderAmount: template.minOrderAmount,
              expiresAt,
            })),
            skipDuplicates: true,
          });

          count = clients.length;
        }
      }

      return { created: template, assignedCount: count };
    });

    return NextResponse.json(
      {
        success: true,
        data: serializeTemplate(created),
        assignedCount,
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json(
        { success: false, error: "Esiste già un coupon con questi dati" },
        { status: 409 }
      );
    }
    if (error?.code === "P2003") {
      return NextResponse.json(
        { success: false, error: "Riferimento non valido durante la creazione del coupon" },
        { status: 400 }
      );
    }
    console.error("Errore POST /api/coupon-templates:", error);
    return NextResponse.json(
      { success: false, error: "Errore nella creazione del coupon" },
      { status: 500 }
    );
  }
}