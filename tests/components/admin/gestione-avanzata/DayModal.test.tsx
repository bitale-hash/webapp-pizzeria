//tests/components/admin/gestione-avanzata/DayModal.test.tsx


import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DayModal, { type CalendarException } from "../../../../src/components/admin/gestione-avanzata/sub-components/DayModal";

const BASE_DAY: CalendarException = {
  date: "2026-12-25",
  isClosed: false,
  hasLunch: false,
  lunchOpen: null,
  lunchClose: null,
  hasDinner: false,
  dinnerOpen: null,
  dinnerClose: null,
  reason: "",
};

describe("DayModal", () => {
  const setSelectedDayModal = vi.fn();
  const onSave = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("chiude la modale su tasto Escape o clic su Annulla", () => {
    render(
      <DayModal
        selectedDayModal={BASE_DAY}
        setSelectedDayModal={setSelectedDayModal}
        onSave={onSave}
      />
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(setSelectedDayModal).toHaveBeenCalledWith(null);

    fireEvent.click(screen.getByRole("button", { name: "Annulla" }));
    expect(setSelectedDayModal).toHaveBeenCalledTimes(2);
    expect(setSelectedDayModal).toHaveBeenLastCalledWith(null);
  });

  it("mostra l'avviso di chiusura quando nessun turno è attivo e salva i dati normalizzati", () => {
    const activeDay: CalendarException = {
      ...BASE_DAY,
      hasLunch: true,
      lunchOpen: "12:30",
      lunchClose: "14:30",
      hasDinner: true,
      dinnerOpen: "19:30",
      dinnerClose: "23:30",
      reason: "Natale",
    };

    const { rerender } = render(
      <DayModal
        selectedDayModal={BASE_DAY}
        setSelectedDayModal={setSelectedDayModal}
        onSave={onSave}
      />
    );

    expect(screen.getByRole("note")).toHaveTextContent(
      /Nessun turno selezionato: il locale risulterà CHIUSO/i
    );

    rerender(
      <DayModal
        selectedDayModal={activeDay}
        setSelectedDayModal={setSelectedDayModal}
        onSave={onSave}
      />
    );

    fireEvent.change(screen.getByLabelText("Apertura pranzo"), {
      target: { value: "12:15" },
    });
    expect(setSelectedDayModal).toHaveBeenLastCalledWith({
      ...activeDay,
      lunchOpen: "12:15",
    });

    fireEvent.change(screen.getByLabelText(/Nota \/ Motivo:/i), {
      target: { value: "Pranzo di Natale" },
    });
    expect(setSelectedDayModal).toHaveBeenLastCalledWith({
      ...activeDay,
      reason: "Pranzo di Natale",
    });

    fireEvent.click(screen.getByRole("button", { name: "Salva Modifiche" }));
    expect(onSave).toHaveBeenCalledWith({
      ...activeDay,
      isClosed: false,
      lunchOpen: "12:30",
      lunchClose: "14:30",
      dinnerOpen: "19:30",
      dinnerClose: "23:30",
      reason: "Natale",
    });
  });
});