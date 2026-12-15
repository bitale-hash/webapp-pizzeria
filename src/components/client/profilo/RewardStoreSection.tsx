//src/components/client/profilo/RewardStoreSection.tsx
"use client";

import React from "react";
import type { CouponTemplate } from "../../../types/promo";
import { useLanguage } from "../../../context/LanguageContext";
import styles from "../../../app/client/profilo/page.module.css";

interface RewardStoreSectionProps {
  points: number;
  rewardTemplates: CouponTemplate[];
  redeemingId: string | null;
  onRedeem: (templateId: string) => void;
}

const DESCRIPTION_STYLE: React.CSSProperties = {
  marginTop: "0.25rem",
};

const ACTION_ROW_STYLE: React.CSSProperties = {
  marginTop: "0.5rem",
};

function toSafeNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export default function RewardStoreSection({
  points,
  rewardTemplates,
  redeemingId,
  onRedeem,
}: RewardStoreSectionProps) {
  const { t, translateDynamic } = useLanguage();
  const safePoints = Math.max(0, toSafeNumber(points, 0));

  return (
    <section className="section m-0">
      <h2 className="sectionTitle">{t("rewardStoreTitle")}</h2>

      {rewardTemplates.length === 0 ? (
        <p className="subtitle">{t("rewardStoreEmpty")}</p>
      ) : (
        <ul className={styles.couponList}>
          {rewardTemplates.map((tpl) => {
            const cost = toSafeNumber(tpl.pointsCost, 0);
            const hasValidCost = cost > 0;
            const canAfford = hasValidCost && safePoints >= cost;
            const isRedeeming = redeemingId === tpl.id;
            const isAnyRedeeming = redeemingId !== null;
            const discountAmount = toSafeNumber(tpl.discountAmount, 0);
            const minOrderAmount = toSafeNumber(tpl.minOrderAmount, 0);
            const validityDays = Math.max(0, toSafeNumber(tpl.validityDays, 0));

            const pointsHint = !hasValidCost
              ? t("pointsCostUnavailable")
              : canAfford
                ? t("pointsRemainingHint", { points: safePoints - cost })
                : t("pointsMissingHint", {
                    points: Math.max(0, cost - safePoints),
                  });

            return (
              <li key={tpl.id} className={`card ${styles.couponItem}`}>
                <div className="flex-between gap-2">
                  <strong className={styles.couponTitle}>
                    {translateDynamic(tpl.title)}
                  </strong>
                  <span className="badgeAvailable">{cost} pt</span>
                </div>

                {tpl.description && (
                  <p className="subtitle" style={DESCRIPTION_STYLE}>
                    {translateDynamic(tpl.description)}
                  </p>
                )}

                <div className={styles.couponAmountRow}>
                  {t("discountLabel")}{" "}
                  <strong>€{discountAmount.toFixed(2)}</strong>
                  {minOrderAmount > 0 && (
                    <span className="subtitle">
                      {t("minOrderShortLabel", {
                        amount: minOrderAmount.toFixed(2),
                      })}
                    </span>
                  )}
                  {validityDays > 0 && (
                    <span className="subtitle">
                      {t("validDaysShortLabel", { days: validityDays })}
                    </span>
                  )}
                </div>

                <div className="flex-between gap-2" style={ACTION_ROW_STYLE}>
                  <span className="subtitle">{pointsHint}</span>

                  <button
                    type="button"
                    className="submitButton"
                    disabled={!canAfford || isRedeeming || isAnyRedeeming}
                    aria-busy={isRedeeming}
                    onClick={() => onRedeem(tpl.id)}
                  >
                    {isRedeeming ? t("redeemingButton") : t("redeemButton")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}