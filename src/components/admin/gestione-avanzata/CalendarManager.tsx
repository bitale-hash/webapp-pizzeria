// components/admin/gestione-avanzata/CalendarManager.tsx
"use client";

import React from "react";
import styles from "./CalendarManager.module.css";
import DayModal from "./sub-components/DayModal";
import SectionLoader from "./sub-components/SectionLoader";
import { useCalendarManager } from "../../../hooks/useCalendarManager";

const WEEK_DAYS = ["lu", "ma", "me", "gi", "ve", "sa", "do"] as const;

export default function CalendarManager() {
  const {
    monthName,
    cells,
    loading,
    errorMessage,
    selectedDayModal,
    setSelectedDayModal,
    nextMonth,
    prevMonth,
    handleSaveModal,
  } = useCalendarManager();

  if (loading) {
    return <SectionLoader message="Caricamento calendario..." />;
  }

  return (
    <div className={styles.ingredientsSection}>
      {errorMessage && (
        <div role="alert" className={styles.messageBoxError}>
          {errorMessage}
        </div>
      )}

      <div className={styles.sectionHeader}>
        <h2 className={`${styles.sectionHeading} ${styles.capitalizeHeading}`}>
          {monthName}
        </h2>
        <div className={styles.periodSelectorContainer}>
          <button
            type="button"
            onClick={prevMonth}
            className={styles.categoryTabBtn}
          >
            Mese Precedente
          </button>
          <button
            type="button"
            onClick={nextMonth}
            className={styles.categoryTabBtn}
          >
            Mese Successivo
          </button>
        </div>
      </div>

      <div className={styles.calendarWeekHeader}>
        {WEEK_DAYS.map((dayLabel) => (
          <div key={dayLabel}>{dayLabel}</div>
        ))}
      </div>

      <div className={styles.calendarGrid}>
        {cells.map((cell) => {
          if (cell.type === "empty") {
            return <div key={cell.key} className={styles.calendarEmptyCell} />;
          }

          return (
            <button
              type="button"
              key={cell.key}
              onClick={() => setSelectedDayModal(cell.dayData)}
              className={`${styles.calendarCell} ${
                cell.isEffectivelyClosed
                  ? styles.calendarCellClosed
                  : styles.calendarCellOpen
              }`}
              aria-label={cell.label}
            >
              <div className={styles.calendarCellHeader}>
                <span>{cell.day}</span>
                <span
                  className={
                    cell.isEffectivelyClosed
                      ? styles.statusRed
                      : styles.statusGreen
                  }
                >
                  {cell.isEffectivelyClosed ? "Chiuso" : "Aperto"}
                </span>
              </div>

              {!cell.isEffectivelyClosed && (
                <div className={styles.calendarCellShifts}>
                  {cell.dayData.hasLunch && <div>Pranzo</div>}
                  {cell.dayData.hasDinner && <div>Cena</div>}
                </div>
              )}

              {cell.dayData.reason && (
                <div
                  className={styles.calendarCellReason}
                  title={cell.dayData.reason}
                >
                  {cell.dayData.reason}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {selectedDayModal && (
        <DayModal
          selectedDayModal={selectedDayModal}
          setSelectedDayModal={setSelectedDayModal}
          onSave={handleSaveModal}
        />
      )}
    </div>
  );
}