//lib/couponAutomation
import crypto from "crypto";
import { prisma } from "./prisma";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function generateUniqueCode(prefix: string): string {
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${randomPart}`;
}

async function createCouponWithUniqueCode(
  tx: any,
  data: {
    userId: string;
    couponTemplateId: string;
    prefix: string;
    discountAmount: any;
    minOrderAmount: any;
    expiresAt: Date | null;
  }
) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateUniqueCode(data.prefix);
    try {
      return await tx.userCoupon.create({
        data: {
          userId: data.userId,
          couponTemplateId: data.couponTemplateId,
          code,
          discountAmount: data.discountAmount,
          minOrderAmount: data.minOrderAmount,
          expiresAt: data.expiresAt,
        },
      });
    } catch (err: any) {
      // P2002 = unique constraint violation (es. collisione su `code`)
      if (err?.code === "P2002") {
        continue;
      }
      throw err;
    }
  }
  throw new Error("Impossibile generare un codice coupon univoco");
}

export interface ReEngagementRunResult {
  evaluatedTemplates: number;
  evaluatedClients: number;
  issuedCount: number;
  skippedCooldownOrExisting: number;
  issued: Array<{
    userId: string;
    email: string;
    templateId: string;
    templateTitle: string;
    code: string;
    expiresAt: Date | null;
  }>;
}

export async function runReEngagementCoupons(now: Date = new Date()): Promise<ReEngagementRunResult> {
  const templates = await prisma.couponTemplate.findMany({
    where: {
      source: "RE_ENGAGEMENT",
      isActive: true,
      inactiveDays: { gt: 0 },
    },
  });

  const clients = await prisma.user.findMany({
    where: { role: "cliente" },
    select: {
      id: true,
      email: true,
      lastOrderAt: true,
      createdAt: true,
    },
  });

  const result: ReEngagementRunResult = {
    evaluatedTemplates: templates.length,
    evaluatedClients: clients.length,
    issuedCount: 0,
    skippedCooldownOrExisting: 0,
    issued: [],
  };

  if (templates.length === 0 || clients.length === 0) {
    return result;
  }

  for (const tpl of templates) {
    const inactiveDays = Number(tpl.inactiveDays ?? 0);
    if (inactiveDays <= 0) continue;

    const inactiveThresholdMs = inactiveDays * MS_PER_DAY;
    const cooldownDays = Number(tpl.cooldownDays ?? 0);
    const cooldownCutoff =
      cooldownDays > 0 ? new Date(now.getTime() - cooldownDays * MS_PER_DAY) : null;

    const validityDays = Number(tpl.validityDays ?? 14);
    const expiresAt =
      validityDays > 0 ? new Date(now.getTime() + validityDays * MS_PER_DAY) : null;

    for (const client of clients) {
      const referenceDate = client.lastOrderAt ?? client.createdAt;
      const inactiveDurationMs = now.getTime() - new Date(referenceDate).getTime();

      if (inactiveDurationMs < inactiveThresholdMs) {
        continue;
      }

      const existingCoupon = await prisma.userCoupon.findFirst({
        where: {
          userId: client.id,
          couponTemplateId: tpl.id,
          ...(cooldownCutoff
            ? { createdAt: { gte: cooldownCutoff } }
            : {}),
        },
        select: { id: true },
      });

      if (existingCoupon) {
        result.skippedCooldownOrExisting += 1;
        continue;
      }

      const created = await prisma.$transaction(async (tx) => {
        // Ricontrollo interno alla transazione per evitare doppie assegnazioni concorrenti
        const raceCheck = await tx.userCoupon.findFirst({
          where: {
            userId: client.id,
            couponTemplateId: tpl.id,
            ...(cooldownCutoff
              ? { createdAt: { gte: cooldownCutoff } }
              : {}),
          },
          select: { id: true },
        });
        if (raceCheck) return null;

        return createCouponWithUniqueCode(tx, {
          userId: client.id,
          couponTemplateId: tpl.id,
          prefix: "TORNA",
          discountAmount: tpl.discountAmount,
          minOrderAmount: tpl.minOrderAmount,
          expiresAt,
        });
      });

      if (created) {
        result.issuedCount += 1;
        result.issued.push({
          userId: client.id,
          email: client.email,
          templateId: tpl.id,
          templateTitle: tpl.title,
          code: created.code,
          expiresAt: created.expiresAt,
        });
      } else {
        result.skippedCooldownOrExisting += 1;
      }
    }
  }

  return result;
}

export interface PromoBroadcastResult {
  templateId: string;
  templateTitle: string;
  totalClients: number;
  issuedCount: number;
  skippedAlreadyAssigned: number;
}

export async function broadcastPromoCoupon(
  templateId: string,
  now: Date = new Date()
): Promise<PromoBroadcastResult> {
  const tpl = await prisma.couponTemplate.findUnique({
    where: { id: templateId },
  });

  if (!tpl) {
    throw new Error("Modello coupon non trovato");
  }

  if (tpl.source !== "PROMO") {
    throw new Error("Il modello selezionato non è di tipo PROMO");
  }

  if (!tpl.isActive) {
    throw new Error("Il modello coupon PROMO non è attivo");
  }

  const clients = await prisma.user.findMany({
    where: { role: "cliente" },
    select: { id: true },
  });

  // Consideriamo "già assegnato" solo chi ha già un coupon di questo template
  // ancora non utilizzato e non ancora scaduto
  const activeAssignments = await prisma.userCoupon.findMany({
    where: {
      couponTemplateId: tpl.id,
      usedAt: null,
      usedOrderId: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { userId: true },
  });

  const hasAvailableSet = new Set(activeAssignments.map((a) => a.userId));
  const validityDays = Number(tpl.validityDays ?? 14);
  const expiresAt =
    validityDays > 0 ? new Date(now.getTime() + validityDays * MS_PER_DAY) : null;

  let issuedCount = 0;
  let skippedAlreadyAssigned = 0;

  for (const client of clients) {
    if (hasAvailableSet.has(client.id)) {
      skippedAlreadyAssigned += 1;
      continue;
    }

    const txOutcome = await prisma.$transaction(async (tx): Promise<"issued" | "skipped"> => {
      const doubleCheck = await tx.userCoupon.findFirst({
        where: {
          userId: client.id,
          couponTemplateId: tpl.id,
          usedAt: null,
          usedOrderId: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { id: true },
      });
      if (doubleCheck) {
        return "skipped";
      }

      await createCouponWithUniqueCode(tx, {
        userId: client.id,
        couponTemplateId: tpl.id,
        prefix: "PROMO",
        discountAmount: tpl.discountAmount,
        minOrderAmount: tpl.minOrderAmount,
        expiresAt,
      });
      return "issued";
    });

    if (txOutcome === "skipped") {
      skippedAlreadyAssigned += 1;
    } else {
      issuedCount += 1;
    }
  }

  return {
    templateId: tpl.id,
    templateTitle: tpl.title,
    totalClients: clients.length,
    issuedCount,
    skippedAlreadyAssigned,
  };
}