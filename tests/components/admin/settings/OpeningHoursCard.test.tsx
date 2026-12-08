//tests/components/admin/settings/OpeningHoursCard.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import OpeningHoursCard, {
  DEFAULT_DAY_SCHEDULE,
  type OpeningSchedule,
} from "../../../../src/components/admin/settings/OpeningHoursCard";

describe("OpeningHoursCard", () => {
  const handleDayChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderizza i 7 giorni della settimana e propaga l'attivazione del turno pranzo e cena", () => {
    render(
      <OpeningHoursCard schedule={{}} handleDayChange={handleDayChange} />
    );

    expect(screen.getByText("Lunedì")).toBeInTheDocument();
    expect(screen.getByText("Domenica")).toBeInTheDocument();

    const lunchCheckboxes = screen.getAllByRole("checkbox", {
      name: /Aperto a Pranzo/i,
    });
    const dinnerCheckboxes = screen.getAllByRole("checkbox", {
      name: /Aperto a Cena/i,
    });

    fireEvent.click(lunchCheckboxes[0]);
    expect(handleDayChange).toHaveBeenCalledWith("monday", "hasLunch", true);

    fireEvent.click(dinnerCheckboxes[4]);
    expect(handleDayChange).toHaveBeenCalledWith("friday", "hasDinner", true);
  });

  it("mostra e aggiorna gli orari di apertura e chiusura quando un turno è attivo", () => {
    const schedule: OpeningSchedule = {
      monday: {
        ...DEFAULT_DAY_SCHEDULE,
        hasLunch: true,
        lunchOpen: "12:00",
        lunchClose: "15:00",
        hasDinner: true,
        dinnerOpen: "19:00",
        dinnerClose: "23:00",
      },
    };

    render(
      <OpeningHoursCard
        schedule={schedule}
        handleDayChange={handleDayChange}
      />
    );

    const lunchOpenInput = screen.getByLabelText("Lunedì pranzo apertura");
    const lunchCloseInput = screen.getByLabelText("Lunedì pranzo chiusura");
    const dinnerOpenInput = screen.getByLabelText("Lunedì cena apertura");
    const dinnerCloseInput = screen.getByLabelText("Lunedì cena chiusura");

    expect(lunchOpenInput).toHaveValue("12:00");
    expect(lunchCloseInput).toHaveValue("15:00");
    expect(dinnerOpenInput).toHaveValue("19:00");
    expect(dinnerCloseInput).toHaveValue("23:00");

    fireEvent.change(lunchOpenInput, { target: { value: "12:30" } });
    expect(handleDayChange).toHaveBeenCalledWith(
      "monday",
      "lunchOpen",
      "12:30"
    );

    fireEvent.change(dinnerCloseInput, { target: { value: "23:30" } });
    expect(handleDayChange).toHaveBeenCalledWith(
      "monday",
      "dinnerClose",
      "23:30"
    );
  });
});