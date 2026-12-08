// src/app/api/coupon-templates/route.ts
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { requireApiRole } from "../../../lib/auth";

function strictNumberSchema(
  errorMsg: string,
  minVal: number,
  minMsg: string,
  maxVal: number,
  maxMsg: string,
  positiveOnly = false
) {
  return z.union([
    z
      .number()
      .finite(errorMsg)
      .refine((n) => (positiveOnly ? n > 0 : n >= minVal), minMsg)
      .max(maxVal, maxMsg),
    z
      .string()
      .trim()
      .min(1, errorMsg)
      .regex(/^-?\d+(\.\d+)?$/, errorMsg)
      .transform((v) => Number(v))
      .refine(
        (n) => Number.isFinite(n) && (positiveOnly ? n > 0 : n >= minVal),
        minMsg
      )
      .refine((n) => n <= maxVal, maxMsg),
  ]);
}

function strictIntSchema(
  errorMsg: string,
  minVal: number,
  minMsg: string,
  maxVal: number,
  maxMsg: string
) {
  return z.union([
    z
      .number()
      .int(errorMsg)
      .min(minVal, minMsg)
      .max(maxVal, maxMsg),
    z
      .string()
      .trim()
      .min(1, errorMsg)
      .regex(/^\d+$/, errorMsg)
      .transform((v) => Number(v))
      .refine(
        (n) => Number.isSafeInteger(n) && n >= minVal && n <= maxVal,
        minMsg
      ),
  ]);
}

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
    discountAmount: strictNumberSchema(
      "Valore sconto non valido",
      0.01,
      "Il valore dello sconto deve essere maggiore di zero",
      10000,
      "Valore sconto fuori limite",
      true
    ),
    minOrderAmount: strictNumberSchema(
      "Importo minimo non valido",
      0,
      "L'importo minimo non può essere negativo",
      100000,
      "Importo minimo fuori limite"
    )
      .optional()
      .default(0),
    validityDays: strictIntSchema(
      "I giorni di validità devono essere interi",
      1,
      "La validità deve essere di almeno 1 giorno",
      3650,
      "Validità troppo lunga"
    )
      .optional()
      .default(14),
    source: z
      .enum(["REWARD_STORE", "RE_ENGAGEMENT", "PROMO"])
      .optional()
      .default("REWARD_STORE"),
    pointsCost: strictIntSchema(
      "Il costo in punti deve essere intero",
      1,
      "Il costo in punti deve essere almeno 1",
      1000000,
      "Costo in punti fuori limite"
    )
      .nullable()
      .optional(),
    inactiveDays: strictIntSchema(
      "I giorni di inattività devono essere interi",
      1,
      "I giorni di inattività devono essere almeno 1",
      3650,
      "Giorni di inattività fuori limite"
    )
      .nullable()
      .optional(),
    cooldownDays: strictIntSchema(
      "I giorni di cooldown devono essere interi",
      0,
      "I giorni di cooldown non possono essere negativi",
      3650,
      "Giorni di cooldown fuori limite"
    )
      .nullable()
      .optional(),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (
      data.source === "REWARD_STORE" &&
      data.pointsCost !== undefined &&
      data.pointsCost !== null &&
      data.pointsCost < 1
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pointsCost"],
        message: "Il costo in punti deve essere almeno 1",
      });
    }
    if (
      data.source === "RE_ENGAGEMENT" &&
      data.inactiveDays !== undefined &&
      data.inactiveDays !== null &&
      data.inactiveDays < 1
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["inactiveDays"],
        message: "I giorni di inattività devono essere almeno 1",
      });
    }
    if (data.minOrderAmount > 0 && !(data.discountAmount / 2 <= data.minOrderAmount)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountAmount"],
        message:
          "La metà dello sconto non può superare l'importo minimo d'ordine impostato",
      });
    }
  });

type CouponTemplateRecord = {
  id: string | number;
  title: string;
  description?: string | null;
  discountAmount: unknown;
  minOrderAmount?: unknown;
  validityDays?: unknown;
  source: string;
  pointsCost?: number | null;
  inactiveDays?: number | null;
  cooldownDays?: number | null;
  isActive: unknown;
};

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function getPrismaErrorCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

function serializeTemplate(c: CouponTemplateRecord) {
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
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const list = await prisma.couponTemplate.findMany({
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      {
        success: true,
        data: list.map(serializeTemplate),
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error("Errore GET /api/coupon-templates:", error);
    return NextResponse.json(
      { success: false, error: "Errore nel caricamento dei coupon" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function POST(request: Request) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = createCouponTemplateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dati coupon non validi",
        },
        { status: 400, headers: noStoreHeaders }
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
          inactiveDays:
            source === "RE_ENGAGEMENT" ? (inactiveDays ?? 30) : null,
          cooldownDays:
            source === "RE_ENGAGEMENT" ? (cooldownDays ?? 90) : null,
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
            Date.now() +
              Math.max(1, template.validityDays) * 24 * 60 * 60 * 1000
          );

          const batchResult = await tx.userCoupon.createMany({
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

          count =
            typeof batchResult?.count === "number"
              ? batchResult.count
              : clients.length;
        }
      }

      return { created: template, assignedCount: count };
    });

    revalidatePath("/admin/coupons");
    revalidatePath("/admin/gestione-avanzata");

    return NextResponse.json(
      {
        success: true,
        data: serializeTemplate(created),
        assignedCount,
      },
      { status: 201, headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === "P2002") {
      return NextResponse.json(
        { success: false, error: "Esiste già un coupon con questi dati" },
        { status: 409, headers: noStoreHeaders }
      );
    }
    if (code === "P2003") {
      return NextResponse.json(
        {
          success: false,
          error: "Riferimento non valido durante la creazione del coupon",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }
    console.error("Errore POST /api/coupon-templates:", error);
    return NextResponse.json(
      { success: false, error: "Errore nella creazione del coupon" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}