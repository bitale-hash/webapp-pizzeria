// components/admin/settings/OpeningHoursCard.tsx
"use client";

import React from "react";
import styles from "./AdminSettings.module.css";

export interface DaySchedule {
  hasLunch: boolean;
  lunchOpen: string;
  lunchClose: string;
  hasDinner: boolean;
  dinnerOpen: string;
  dinnerClose: string;
}

export type OpeningSchedule = Record<string, DaySchedule>;

export const DEFAULT_DAY_SCHEDULE: Readonly<DaySchedule> = {
  hasLunch: false,
  lunchOpen: "12:00",
  lunchClose: "15:00",
  hasDinner: false,
  dinnerOpen: "19:00",
  dinnerClose: "23:00",
};

const DAYS_OF_WEEK = [
  { key: "monday", label: "Lunedì" },
  { key: "tuesday", label: "Martedì" },
  { key: "wednesday", label: "Mercoledì" },
  { key: "thursday", label: "Giovedì" },
  { key: "friday", label: "Venerdì" },
  { key: "saturday", label: "Sabato" },
  { key: "sunday", label: "Domenica" },
] as const;

const TIME_INPUT_STYLE: React.CSSProperties = { padding: "0.3rem" };

interface Props {
  schedule: OpeningSchedule;
  handleDayChange: (
    dayKey: string,
    field: keyof DaySchedule,
    value: DaySchedule[keyof DaySchedule]
  ) => void;
}

export default function OpeningHoursCard({
  schedule,
  handleDayChange,
}: Props) {
  return (
    <div className="cardBox">
      <h3 className="cardTitle">Orari di Apertura per Giorno e Turno</h3>

      {DAYS_OF_WEEK.map(({ key, label }) => {
        const dayData = schedule[key] ?? DEFAULT_DAY_SCHEDULE;

        return (
          <div key={key} className={styles.dayScheduleRow}>
            <span className={styles.dayLabel}>{label}</span>

            <div className={styles.shiftsGrid}>
              {/* TURNO PRANZO */}
              <div className={styles.shiftBox}>
                <label className={styles.shiftLabel}>
                  <input
                    type="checkbox"
                    checked={dayData.hasLunch}
                    onChange={(e) =>
                      handleDayChange(key, "hasLunch", e.target.checked)
                    }
                    className="checkboxInput"
                  />
                  Aperto a Pranzo
                </label>

                {dayData.hasLunch && (
                  <div className={styles.timeInputsContainer}>
                    <input
                      type="time"
                      aria-label={`${label} pranzo apertura`}
                      value={dayData.lunchOpen}
                      onChange={(e) =>
                        handleDayChange(key, "lunchOpen", e.target.value)
                      }
                      className="input"
                      style={TIME_INPUT_STYLE}
                    />
                    <span className={styles.timeSeparator}>-</span>
                    <input
                      type="time"
                      aria-label={`${label} pranzo chiusura`}
                      value={dayData.lunchClose}
                      onChange={(e) =>
                        handleDayChange(key, "lunchClose", e.target.value)
                      }
                      className="input"
                      style={TIME_INPUT_STYLE}
                    />
                  </div>
                )}
              </div>

              {/* TURNO CENA */}
              <div className={styles.shiftBox}>
                <label className={styles.shiftLabel}>
                  <input
                    type="checkbox"
                    checked={dayData.hasDinner}
                    onChange={(e) =>
                      handleDayChange(key, "hasDinner", e.target.checked)
                    }
                    className="checkboxInput"
                  />
                  Aperto a Cena
                </label>

                {dayData.hasDinner && (
                  <div className={styles.timeInputsContainer}>
                    <input
                      type="time"
                      aria-label={`${label} cena apertura`}
                      value={dayData.dinnerOpen}
                      onChange={(e) =>
                        handleDayChange(key, "dinnerOpen", e.target.value)
                      }
                      className="input"
                      style={TIME_INPUT_STYLE}
                    />
                    <span className={styles.timeSeparator}>-</span>
                    <input
                      type="time"
                      aria-label={`${label} cena chiusura`}
                      value={dayData.dinnerClose}
                      onChange={(e) =>
                        handleDayChange(key, "dinnerClose", e.target.value)
                      }
                      className="input"
                      style={TIME_INPUT_STYLE}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}