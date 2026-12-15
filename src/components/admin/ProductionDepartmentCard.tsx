// components/admin/settings/ProductionDepartmentCard.tsx
"use client";

import React, { useCallback, useId, useMemo, useState } from "react";
import styles from "./settings/AdminSettings.module.css";

const CYCLE_TIME_MINUTES = 15;
const MAX_PRODUCTION_DEPARTMENTS = 2;
const SUBMIT_BTN_STYLE: React.CSSProperties = { width: "auto" };
const FEEDBACK_STYLE: React.CSSProperties = { marginBottom: "0.75rem" };

export interface Department {
  id: number;
  name: string;
  maxCapacity?: number | null;
  cycleTimeMinutes?: number | null;
  fixedTimeMinutes?: number | null;
}

interface Props {
  departments: Department[];
  onRefresh: () => void;
}

function parsePositiveInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (Number.isNaN(parsed) || parsed <= 0) return null;
  return parsed;
}

export default function ProductionDepartmentCard({
  departments,
  onRefresh,
}: Props) {
  const nameId = useId();
  const maxCapacityId = useId();
  const cycleTimeId = useId();
  const fixedTimeId = useId();

  const [name, setName] = useState("");
  const [maxCapacity, setMaxCapacity] = useState("");
  const [fixedTimeMinutes, setFixedTimeMinutes] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "error" | "status";
    message: string;
  } | null>(null);

  const productionDeptsCount = useMemo(
    () => departments.filter((d) => !d.fixedTimeMinutes).length,
    [departments]
  );
  const isMaxProductionDeptsReached =
    productionDeptsCount >= MAX_PRODUCTION_DEPARTMENTS;

  const isUsingFixedTime = Boolean(fixedTimeMinutes.trim());
  const isUsingCycle = Boolean(maxCapacity.trim());

  const handleCreateDepartment = useCallback(async () => {
    if (saving) return;
    const trimmedName = name.trim();
    if (!trimmedName) return;

    setFeedback(null);

    if (!isUsingFixedTime && isMaxProductionDeptsReached) {
      setFeedback({
        type: "error",
        message:
          "Hai già raggiunto il limite massimo di 2 reparti di produzione. Puoi aggiungere solo reparti a tempo fisso (es. Bevande).",
      });
      return;
    }

    const parsedMaxCapacity = parsePositiveInt(maxCapacity);
    const parsedFixedTime = parsePositiveInt(fixedTimeMinutes);

    setSaving(true);
    try {
      const res = await fetch("/api/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          maxCapacity: isUsingFixedTime ? null : parsedMaxCapacity,
          cycleTimeMinutes: isUsingFixedTime ? null : CYCLE_TIME_MINUTES,
          fixedTimeMinutes: isUsingFixedTime ? parsedFixedTime : null,
        }),
      });

      const result = await res.json().catch(() => null);
      if (res.ok && result?.success) {
        setName("");
        setMaxCapacity("");
        setFixedTimeMinutes("");
        setFeedback({
          type: "status",
          message: `Reparto "${trimmedName}" creato con successo.`,
        });
        onRefresh();
      } else {
        setFeedback({
          type: "error",
          message: result?.error || "Errore nella creazione del reparto",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Errore di rete durante la creazione del reparto.",
      });
    } finally {
      setSaving(false);
    }
  }, [
    saving,
    name,
    isUsingFixedTime,
    isMaxProductionDeptsReached,
    maxCapacity,
    fixedTimeMinutes,
    onRefresh,
  ]);

  const handleDeleteDepartment = useCallback(
    async (id: number) => {
      if (deletingId !== null) return;
      setFeedback(null);
      setDeletingId(id);
      try {
        const res = await fetch(`/api/departments/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        const result = await res.json().catch(() => null);
        if (res.ok && result?.success) {
          setConfirmDeleteId(null);
          setFeedback({
            type: "status",
            message: "Reparto eliminato con successo.",
          });
          onRefresh();
        } else {
          setFeedback({
            type: "error",
            message: result?.error || "Errore durante l'eliminazione",
          });
        }
      } catch {
        setFeedback({
          type: "error",
          message: "Errore di rete durante l'eliminazione del reparto.",
        });
      } finally {
        setDeletingId(null);
      }
    },
    [deletingId, onRefresh]
  );

  const isCapacityDisabled = isUsingFixedTime || isMaxProductionDeptsReached;

  return (
    <div className="cardBox">
      <h2 className="cardTitle">Reparti</h2>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={styles.infoNoticeBox}
          style={FEEDBACK_STYLE}
        >
          {feedback.message}
        </div>
      )}

      {isMaxProductionDeptsReached && (
        <div className={styles.infoNoticeBox}>
          Hai raggiunto il limite di <strong>2 reparti di produzione</strong>.
          Puoi comunque continuare a creare quanti reparti a{" "}
          <strong>Tempo Fisso</strong> desideri (es. Bevande).
        </div>
      )}

      <div className={styles.formGrid}>
        <div>
          <label htmlFor={nameId} className={styles.dayLabel}>
            Nome Reparto
          </label>
          <input
            id={nameId}
            type="text"
            placeholder="Es. Panini, Bevande..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={saving}
            className="input"
          />
        </div>

        <div>
          <label htmlFor={maxCapacityId} className={styles.dayLabel}>
            Capacità Max per ciclo
          </label>
          <input
            id={maxCapacityId}
            type="number"
            min={1}
            placeholder="Es. 10"
            value={maxCapacity}
            onChange={(e) => setMaxCapacity(e.target.value)}
            disabled={saving || isCapacityDisabled}
            className={`input ${styles.inputFullWidth} ${
              isCapacityDisabled ? styles.inputDisabledFixed : ""
            }`}
          />
        </div>

        <div>
          <label htmlFor={cycleTimeId} className={styles.dayLabel}>
            Tempo Ciclo (min)
          </label>
          <input
            id={cycleTimeId}
            type="number"
            value={CYCLE_TIME_MINUTES}
            disabled
            className={`input ${styles.inputFullWidth} ${styles.inputDisabledCycle}`}
          />
        </div>

        <div>
          <label htmlFor={fixedTimeId} className={styles.dayLabel}>
            Oppure Tempo Fisso (min)
          </label>
          <input
            id={fixedTimeId}
            type="number"
            min={1}
            placeholder="Es. 1"
            value={fixedTimeMinutes}
            onChange={(e) => setFixedTimeMinutes(e.target.value)}
            disabled={saving || isUsingCycle}
            className={`input ${styles.inputFullWidth} ${
              isUsingCycle ? styles.inputDisabledFixedTime : ""
            }`}
          />
        </div>
      </div>

      <div className={styles.marginTopMedium}>
        <button
          type="button"
          onClick={() => void handleCreateDepartment()}
          disabled={saving || !name.trim()}
          aria-busy={saving}
          className="submitButton"
          style={SUBMIT_BTN_STYLE}
        >
          {saving ? "Creazione..." : "Aggiungi Reparto"}
        </button>
      </div>

      <h3 className={styles.sectionSubTitle}>
        Reparti Attivi ({departments.length})
      </h3>
      <div className={styles.ovensListContainer}>
        {departments.length === 0 ? (
          <p className="subtitle">Nessun reparto configurato.</p>
        ) : (
          departments.map((dept: Department) => {
            const isConfirmingDelete = confirmDeleteId === dept.id;
            const isDeletingThis = deletingId === dept.id;

            return (
              <div key={dept.id} className={styles.ovenRow}>
                <div>
                  <span className={styles.ovenTitle}>{dept.name}</span>
                  <div className={styles.deptDetailsText}>
                    {dept.fixedTimeMinutes ? (
                      <span>
                        Tempo Fisso: <strong>{dept.fixedTimeMinutes} min</strong>
                      </span>
                    ) : (
                      <span>
                        Capacità Max:{" "}
                        <strong>{dept.maxCapacity || "N/D"}</strong> | Tempo
                        Ciclo: <strong>{CYCLE_TIME_MINUTES} min</strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className={styles.ovenControls}>
                  {isConfirmingDelete ? (
                    <>
                      <button
                        type="button"
                        disabled={isDeletingThis}
                        onClick={() => void handleDeleteDepartment(dept.id)}
                        className={styles.deleteOvenButton}
                      >
                        {isDeletingThis ? "Eliminazione..." : "Conferma"}
                      </button>
                      <button
                        type="button"
                        disabled={isDeletingThis}
                        onClick={() => setConfirmDeleteId(null)}
                        className="buttonToggle"
                      >
                        Annulla
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={deletingId !== null}
                      onClick={() => setConfirmDeleteId(dept.id)}
                      className={styles.deleteOvenButton}
                    >
                      Elimina
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}