//src/components/client/profilo/LoyaltyStatsCard.tsx
"use client";

import React from "react";
import type { ClientProfile } from "../../../types/index";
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
  const safePoints = toSafePoints(profile.points);
  const roleLabel = profile.role?.trim() || "Cliente";

  return (
    <section className="section m-0">
      <h2 className="sectionTitle">Fedeltà &amp; Attività</h2>

      <div className="statsGrid">
        <div className={`statCard ${styles.pointsHighlight}`}>
          <div className="statTitle">Punti disponibili</div>
          <div className="statValue">{safePoints} pt</div>
        </div>

        <div className="statCard">
          <div className="statTitle">Ultimo ordine</div>
          <div className={`statValue ${styles.lastOrderValue}`}>
            {formatPromoDate(profile.lastOrderAt)}
          </div>
        </div>
      </div>

      <p className="subtitle">
        Ruolo account:{" "}
        <strong className={styles.metaStrong}>{roleLabel}</strong> · Iscritto
        dal {formatPromoDate(profile.createdAt)}
      </p>
    </section>
  );
}