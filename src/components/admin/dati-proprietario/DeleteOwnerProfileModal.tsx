//src/components/admin/dati-proprietario/DeleteOwnerProfileModal.tsx

"use client";

import React, { useEffect, useId } from "react";
import styles from "../../../app/admin/owner-profile/page.module.css";

interface DeleteOwnerProfileModalProps {
  isOpen: boolean;
  businessName: string;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteOwnerProfileModal({
  isOpen,
  businessName,
  deleting,
  onCancel,
  onConfirm,
}: DeleteOwnerProfileModalProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deleting) {
        onCancel();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, deleting, onCancel]);

  if (!isOpen) return null;

  const safeBusinessName = businessName.trim() || "profilo selezionato";

  return (
    <div
      className="modalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <div className="modalCard">
        <h3 id={titleId} className={`cardTitle ${styles.modalTitle}`}>
          Conferma eliminazione
        </h3>
        <p id={descriptionId} className={`subtitle ${styles.modalDescription}`}>
          Vuoi davvero eliminare i dati del proprietario ({safeBusinessName})?
        </p>
        <div className="flex gap-3 justify-between">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className={`buttonToggle ${styles.modalBtn}`}
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            aria-busy={deleting}
            className={`buttonDanger ${styles.modalBtn}`}
          >
            {deleting ? "Eliminazione..." : "Elimina"}
          </button>
        </div>
      </div>
    </div>
  );
}