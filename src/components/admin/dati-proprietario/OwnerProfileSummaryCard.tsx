//src/components/admin/dati-proprietario/OwnerProfileSummaryCard.tsx

"use client";

import React from "react";
import type { OwnerProfile } from "../../../hooks/useOwnerProfile";
import styles from "../../../app/admin/owner-profile/page.module.css";

interface OwnerProfileSummaryCardProps {
  profile: OwnerProfile;
  disabled?: boolean;
  onRequestDelete: () => void;
}

function formatOwnerFullName(profile: OwnerProfile): string {
  const fullName = `${profile.firstName ?? ""} ${profile.lastName ?? ""}`.trim();
  return fullName || "—";
}

function formatPair(first: string | null, second: string | null): string {
  const left = first?.trim() || "—";
  const right = second?.trim() || "—";
  return `${left} / ${right}`;
}

export default function OwnerProfileSummaryCard({
  profile,
  disabled = false,
  onRequestDelete,
}: OwnerProfileSummaryCardProps) {
  const businessName = profile.businessName?.trim() || "—";

  return (
    <section
      aria-label="Riepilogo profilo proprietario"
      className={`section ${styles.summarySection}`}
    >
      <div className={`flex-between flex-wrap gap-3 ${styles.summaryHeader}`}>
        <h2 className={`sectionTitle ${styles.noMargin}`}>Riepilogo Attuale</h2>
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={onRequestDelete}
            className="buttonDanger"
            disabled={disabled}
            aria-disabled={disabled}
          >
            Elimina profilo
          </button>
        </div>
      </div>

      <div className={`statsGrid ${styles.summaryGrid}`}>
        <div className="statCard">
          <div className="statTitle">Titolare</div>
          <div className={`statValue ${styles.summaryValue}`}>
            {formatOwnerFullName(profile)}
          </div>
        </div>
        <div className="statCard">
          <div className="statTitle">Ragione Sociale</div>
          <div className={`statValue ${styles.summaryValue}`}>
            {businessName}
          </div>
        </div>
        <div className="statCard">
          <div className="statTitle">Partita IVA / Codice Fiscale</div>
          <div className={`statValue ${styles.summaryValue}`}>
            {formatPair(profile.vatNumber, profile.fiscalCode)}
          </div>
        </div>
        <div className="statCard">
          <div className="statTitle">PEC / Codice SDI</div>
          <div className={`statValue ${styles.summaryValue}`}>
            {formatPair(profile.pec, profile.sdiCode)}
          </div>
        </div>
      </div>
    </section>
  );
}