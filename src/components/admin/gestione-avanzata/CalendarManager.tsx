// components/admin/gestione-avanzata/CalendarManager.tsx
'use client';

import { useState, useEffect } from 'react';
import styles from './CalendarManager.module.css'; // 👈 Aggiornato al modulo specifico
import DayModal from './sub-components/DayModal';
import { getDayData, type CalendarException } from '../../../util/calendarUtils';

function getRomeInitialMonthDate(): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());

  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);

  return new Date(year, (month || 1) - 1, 1);
}

export default function CalendarManager() {
  const [currentDate, setCurrentDate] = useState<Date>(() => getRomeInitialMonthDate());
  const [exceptions, setExceptions] = useState<CalendarException[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [selectedDayModal, setSelectedDayModal] = useState<CalendarException | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [resCal, resSet] = await Promise.all([
          fetch('/api/calendar'),
          fetch('/api/settings')
        ]);

        const dataCal = await resCal.json();
        const dataSet = await resSet.json();

        if (dataCal.success) setExceptions(dataCal.exceptions);
        if (dataSet.success) setSettings(dataSet.settings);
      } catch (error) {
        console.error('Errore caricamento dati:', error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));

  const handleSaveModal = async (finalData: CalendarException) => {
    try {
      const res = await fetch('/api/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalData),
      });

      const data = await res.json();
      if (data.success) {
        setExceptions((prev) => {
          const filtered = prev.filter((item) => item.date !== finalData.date);
          return [...filtered, data.exception];
        });
        setSelectedDayModal(null);
      }
    } catch (error) {
      console.error('Errore salvataggio:', error);
    }
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthName = currentDate.toLocaleString('it-IT', { month: 'long', year: 'numeric' });

  const firstDayOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  
  let startDayIndex = firstDayOfMonth.getDay() - 1;
  if (startDayIndex === -1) startDayIndex = 6; 

  const calendarCells = [];

  for (let i = 0; i < startDayIndex; i++) {
    calendarCells.push(<div key={`empty-${i}`} className={styles.calendarEmptyCell}></div>);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dayFormatted = String(day).padStart(2, '0');
    const monthFormatted = String(month + 1).padStart(2, '0');
    const dateString = `${year}-${monthFormatted}-${dayFormatted}`;

    const currentLoopDate = new Date(year, month, day);
    let jsDay = currentLoopDate.getDay() - 1;
    if (jsDay === -1) jsDay = 6;

    const dayData = getDayData(dateString, jsDay, exceptions, settings);
    const isEffectivelyClosed = dayData.isClosed || (!dayData.hasLunch && !dayData.hasDinner);

    calendarCells.push(
      <div
        key={dateString}
        onClick={() => setSelectedDayModal(dayData)}
        className={`${styles.calendarCell} ${isEffectivelyClosed ? styles.calendarCellClosed : styles.calendarCellOpen}`}
      >
        <div className={styles.calendarCellHeader}>
          <span>{day}</span>
          <span className={isEffectivelyClosed ? styles.statusRed : styles.statusGreen}>
            {isEffectivelyClosed ? 'Chiuso' : 'Aperto'}
          </span>
        </div>

        {!isEffectivelyClosed && (
          <div className={styles.calendarCellShifts}>
            {dayData.hasLunch && <div>Pranzo</div>}
            {dayData.hasDinner && <div>Cena</div>}
          </div>
        )}

        {dayData.reason && (
          <div className={styles.calendarCellReason} title={dayData.reason}>
            📝 {dayData.reason}
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>Caricamento calendario...</p>
      </div>
    );
  }

  return (
    <div className={styles.ingredientsSection}>
      <div className={styles.sectionHeader}>
        <h2 className={`${styles.sectionHeading} ${styles.capitalizeHeading}`}>
          📅 {monthName}
        </h2>
        <div className={styles.periodSelectorContainer}>
          <button type="button" onClick={prevMonth} className={styles.categoryTabBtn}>▲ Mese Precedente</button>
          <button type="button" onClick={nextMonth} className={styles.categoryTabBtn}>Mese Successivo ▼</button>
        </div>
      </div>

      <div className={styles.calendarWeekHeader}>
        <div>lu</div><div>ma</div><div>me</div><div>gi</div><div>ve</div><div>sa</div><div>do</div>
      </div>

      <div className={styles.calendarGrid}>
        {calendarCells}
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