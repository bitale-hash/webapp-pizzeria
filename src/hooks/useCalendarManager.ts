//src/hooks/useCalendarManager.ts

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getDayData, type CalendarException } from "../util/calendarUtils";

export interface CalendarDayCell {
  type: "empty";
  key: string;
}

export interface CalendarFilledDayCell {
  type: "day";
  key: string;
  day: number;
  dateString: string;
  label: string;
  isEffectivelyClosed: boolean;
  dayData: CalendarException;
}

export type CalendarCellItem = CalendarDayCell | CalendarFilledDayCell;

function getRomeInitialMonthDate(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);

  return new Date(year, (month || 1) - 1, 1);
}

export function useCalendarManager(initialDate?: Date) {
  const [currentDate, setCurrentDate] = useState<Date>(
    () => initialDate ?? getRomeInitialMonthDate()
  );
  const [exceptions, setExceptions] = useState<CalendarException[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedDayModal, setSelectedDayModal] =
    useState<CalendarException | null>(null);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
      setErrorMessage(null);
    }

    try {
      const [resCal, resSet] = await Promise.all([
        fetch("/api/calendar", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);

      const dataCal = await resCal.json().catch(() => ({}));
      const dataSet = await resSet.json().catch(() => ({}));

      if (!resCal.ok || dataCal.success === false) {
        throw new Error(
          dataCal.error || `Errore caricamento calendario (${resCal.status})`
        );
      }
      if (!resSet.ok || dataSet.success === false) {
        throw new Error(
          dataSet.error || `Errore caricamento impostazioni (${resSet.status})`
        );
      }

      if (!isMountedRef.current) return;

      if (Array.isArray(dataCal.exceptions)) {
        setExceptions(dataCal.exceptions);
      }
      if (dataSet.settings && typeof dataSet.settings === "object") {
        setSettings(dataSet.settings);
      }
    } catch (error) {
      if (isMountedRef.current) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Impossibile caricare i dati del calendario."
        );
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const nextMonth = useCallback(() => {
    setCurrentDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  }, []);

  const prevMonth = useCallback(() => {
    setCurrentDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  }, []);

  const handleSaveModal = useCallback(async (finalData: CalendarException) => {
    if (isMountedRef.current) {
      setErrorMessage(null);
    }

    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(finalData),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || data.success === false) {
        throw new Error(
          data.error || `Errore durante il salvataggio (${res.status})`
        );
      }

      const savedException: CalendarException = data.exception ?? finalData;

      if (!isMountedRef.current) return;

      setExceptions((prev) => {
        const filtered = prev.filter((item) => item.date !== savedException.date);
        return [...filtered, savedException];
      });
      setSelectedDayModal(null);
    } catch (error) {
      if (isMountedRef.current) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Errore durante il salvataggio della modifica."
        );
      }
    }
  }, []);

  const monthName = useMemo(
    () =>
      currentDate.toLocaleString("it-IT", { month: "long", year: "numeric" }),
    [currentDate]
  );

  const cells = useMemo<CalendarCellItem[]>(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    let startDayIndex = firstDayOfMonth.getDay() - 1;
    if (startDayIndex === -1) startDayIndex = 6;

    const result: CalendarCellItem[] = [];

    for (let i = 0; i < startDayIndex; i++) {
      result.push({ type: "empty", key: `empty-${i}` });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dayFormatted = String(day).padStart(2, "0");
      const monthFormatted = String(month + 1).padStart(2, "0");
      const dateString = `${year}-${monthFormatted}-${dayFormatted}`;

      const currentLoopDate = new Date(year, month, day);
      let jsDay = currentLoopDate.getDay() - 1;
      if (jsDay === -1) jsDay = 6;

      const dayData = getDayData(dateString, jsDay, exceptions, settings);
      const isEffectivelyClosed =
        dayData.isClosed || (!dayData.hasLunch && !dayData.hasDinner);

      result.push({
        type: "day",
        key: dateString,
        day,
        dateString,
        label: `${day} ${monthName}: ${isEffectivelyClosed ? "Chiuso" : "Aperto"}`,
        isEffectivelyClosed,
        dayData,
      });
    }

    return result;
  }, [currentDate, exceptions, settings, monthName]);

  return {
    currentDate,
    monthName,
    cells,
    loading,
    errorMessage,
    selectedDayModal,
    setSelectedDayModal,
    nextMonth,
    prevMonth,
    handleSaveModal,
    loadData,
  };
}