//src/components/client/profilo/LoyaltyStatsCard.tsx
"use client";

import React from "react";
import type { ClientProfile } from "../../../types/index";
import { useLanguage } from "../../../context/LanguageContext";
import { formatPromoDate } from "../../../util/promoUtils";
import styles from "../../../app/client/profilo/page.module.css";

interface LoyaltyStatsCardProps {
  profile: ClientProfile;
}

function toSafePoints(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

export default function LoyaltyStatsCard({ profile }: LoyaltyStatsCardProps) {
  const { t } = useLanguage();
  const safePoints = toSafePoints(profile.points);
  const roleLabel = profile.role?.trim() || t("defaultClientRole");

  return (
    <section className="section m-0">
      <h2 className="sectionTitle">{t("loyaltyActivityTitle")}</h2>

      <div className="statsGrid">
        <div className={`statCard ${styles.pointsHighlight}`}>
          <div className="statTitle">{t("availablePointsLabel")}</div>
          <div className="statValue">{safePoints} pt</div>
        </div>

        <div className="statCard">
          <div className="statTitle">{t("lastOrderLabel")}</div>
          <div className={`statValue ${styles.lastOrderValue}`}>
            {formatPromoDate(profile.lastOrderAt)}
          </div>
        </div>
      </div>

      <p className="subtitle">
        {t("accountRoleLabel")}{" "}
        <strong className={styles.metaStrong}>{roleLabel}</strong> ·{" "}
        {t("memberSinceLabel")} {formatPromoDate(profile.createdAt)}
      </p>
    </section>
  );
}