// components/admin/gestione-avanzata/sub-components/DayModal.tsx  
"use client";

import React, { useCallback, useEffect, useId } from "react";
import styles from "./DayModal.module.css";

const DEFAULT_LUNCH_OPEN = "12:00";
const DEFAULT_LUNCH_CLOSE = "15:00";
const DEFAULT_DINNER_OPEN = "19:00";
const DEFAULT_DINNER_CLOSE = "23:00";

export interface CalendarException {
  id?: number;
  date: string;
  isClosed: boolean;
  hasLunch: boolean;
  lunchOpen?: string | null;
  lunchClose?: string | null;
  hasDinner: boolean;
  dinnerOpen?: string | null;
  dinnerClose?: string | null;
  reason?: string | null;
}

export interface DayModalProps {
  selectedDayModal: CalendarException;
  setSelectedDayModal: (day: CalendarException | null) => void;
  onSave: (finalData: CalendarException) => void;
}

export function buildNormalizedException(
  day: CalendarException
): CalendarException {
  const isClosed = !day.hasLunch && !day.hasDinner;

  return {
    ...day,
    isClosed,
    lunchOpen: day.hasLunch ? day.lunchOpen || DEFAULT_LUNCH_OPEN : null,
    lunchClose: day.hasLunch ? day.lunchClose || DEFAULT_LUNCH_CLOSE : null,
    dinnerOpen: day.hasDinner ? day.dinnerOpen || DEFAULT_DINNER_OPEN : null,
    dinnerClose: day.hasDinner ? day.dinnerClose || DEFAULT_DINNER_CLOSE : null,
  };
}

export default function DayModal({
  selectedDayModal,
  setSelectedDayModal,
  onSave,
}: DayModalProps) {
  const reasonInputId = useId();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedDayModal(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setSelectedDayModal]);

  const handleToggleLunch = useCallback(
    (checked: boolean) => {
      setSelectedDayModal({
        ...selectedDayModal,
        hasLunch: checked,
        lunchOpen: checked
          ? selectedDayModal.lunchOpen || DEFAULT_LUNCH_OPEN
          : null,
        lunchClose: checked
          ? selectedDayModal.lunchClose || DEFAULT_LUNCH_CLOSE
          : null,
      });
    },
    [selectedDayModal, setSelectedDayModal]
  );

  const handleToggleDinner = useCallback(
    (checked: boolean) => {
      setSelectedDayModal({
        ...selectedDayModal,
        hasDinner: checked,
        dinnerOpen: checked
          ? selectedDayModal.dinnerOpen || DEFAULT_DINNER_OPEN
          : null,
        dinnerClose: checked
          ? selectedDayModal.dinnerClose || DEFAULT_DINNER_CLOSE
          : null,
      });
    },
    [selectedDayModal, setSelectedDayModal]
  );

  const handleFieldChange = useCallback(
    (
      field: "lunchOpen" | "lunchClose" | "dinnerOpen" | "dinnerClose" | "reason",
      value: string
    ) => {
      setSelectedDayModal({
        ...selectedDayModal,
        [field]: value,
      });
    },
    [selectedDayModal, setSelectedDayModal]
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      onSave(buildNormalizedException(selectedDayModal));
    },
    [onSave, selectedDayModal]
  );

  const isClosedWarningVisible =
    !selectedDayModal.hasLunch && !selectedDayModal.hasDinner;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Configura Giorno: ${selectedDayModal.date}`}
      className={styles.modalOverlay || "modalOverlay"}
    >
      <div className={styles.modalCard || "modalCard"}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionHeading}>
            Configura Giorno: {selectedDayModal.date}
          </h3>
        </div>

        <form onSubmit={handleSubmit} className={styles.flexColumnGap}>
          {/* Checkbox Pranzo */}
          <div className={styles.metricCard}>
            <label
              className={`${styles.flexAlignCenter} ${styles.clickableLabel}`}
            >
              <input
                type="checkbox"
                checked={selectedDayModal.hasLunch}
                onChange={(e) => handleToggleLunch(e.target.checked)}
              />
              <span className={styles.boldText}>Apertura Pranzo</span>
            </label>
            {selectedDayModal.hasLunch && (
              <div className={styles.consumptionDetailsRow}>
                <input
                  type="time"
                  aria-label="Apertura pranzo"
                  value={selectedDayModal.lunchOpen || DEFAULT_LUNCH_OPEN}
                  onChange={(e) => handleFieldChange("lunchOpen", e.target.value)}
                  className={`${styles.quantityInput} ${styles.timeInput}`}
                />
                <span>-</span>
                <input
                  type="time"
                  aria-label="Chiusura pranzo"
                  value={selectedDayModal.lunchClose || DEFAULT_LUNCH_CLOSE}
                  onChange={(e) =>
                    handleFieldChange("lunchClose", e.target.value)
                  }
                  className={`${styles.quantityInput} ${styles.timeInput}`}
                />
              </div>
            )}
          </div>

          {/* Checkbox Cena */}
          <div className={styles.metricCard}>
            <label
              className={`${styles.flexAlignCenter} ${styles.clickableLabel}`}
            >
              <input
                type="checkbox"
                checked={selectedDayModal.hasDinner}
                onChange={(e) => handleToggleDinner(e.target.checked)}
              />
              <span className={styles.boldText}>Apertura Cena</span>
            </label>
            {selectedDayModal.hasDinner && (
              <div className={styles.consumptionDetailsRow}>
                <input
                  type="time"
                  aria-label="Apertura cena"
                  value={selectedDayModal.dinnerOpen || DEFAULT_DINNER_OPEN}
                  onChange={(e) =>
                    handleFieldChange("dinnerOpen", e.target.value)
                  }
                  className={`${styles.quantityInput} ${styles.timeInput}`}
                />
                <span>-</span>
                <input
                  type="time"
                  aria-label="Chiusura cena"
                  value={selectedDayModal.dinnerClose || DEFAULT_DINNER_CLOSE}
                  onChange={(e) =>
                    handleFieldChange("dinnerClose", e.target.value)
                  }
                  className={`${styles.quantityInput} ${styles.timeInput}`}
                />
              </div>
            )}
          </div>

          {isClosedWarningVisible && (
            <div
              role="note"
              className={`${styles.messageBoxError} ${styles.errorFontSize}`}
            >
              Nessun turno selezionato: il locale risulterà CHIUSO in questa
              giornata.
            </div>
          )}

          {/* Motivazione */}
          <div className={styles.reasonContainer}>
            <label htmlFor={reasonInputId} className={styles.unitLabel}>
              Nota / Motivo:
            </label>
            <input
              id={reasonInputId}
              type="text"
              placeholder="Es. Festività, Ferie..."
              value={selectedDayModal.reason || ""}
              onChange={(e) => handleFieldChange("reason", e.target.value)}
              className={`${styles.quantityInput} ${styles.reasonInput}`}
            />
          </div>

          {/* Bottoni azione */}
          <div className={styles.modalActionsRow}>
            <button
              type="button"
              onClick={() => setSelectedDayModal(null)}
              className={styles.cancelBtn}
            >
              Annulla
            </button>
            <button type="submit" className={styles.saveButton}>
              Salva Modifiche
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}