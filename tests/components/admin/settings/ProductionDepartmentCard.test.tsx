//tests/components/admin/settings/ProductionDepartmentCard.test.tsx

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ProductionDepartmentCard, {
  type Department,
} from "../../../../src/components/admin/settings/ProductionDepartmentCard";

const SAMPLE_DEPARTMENTS: Department[] = [
  { id: 1, name: "Forno Pizze", maxCapacity: 12, cycleTimeMinutes: 15 },
  { id: 2, name: "Friggitrice", maxCapacity: 8, cycleTimeMinutes: 15 },
];

describe("ProductionDepartmentCard", () => {
  const onRefresh = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("crea un reparto di produzione e invoca onRefresh", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ProductionDepartmentCard departments={[]} onRefresh={onRefresh} />);

    fireEvent.change(screen.getByLabelText("Nome Reparto"), {
      target: { value: "Forno Pizze" },
    });
    fireEvent.change(screen.getByLabelText("Capacità Max per ciclo"), {
      target: { value: "10" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Aggiungi Reparto" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/departments",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Forno Pizze",
            maxCapacity: 10,
            cycleTimeMinutes: 15,
            fixedTimeMinutes: null,
          }),
        })
      );
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });
  });

  it("blocca nuovi reparti di produzione oltre il limite di 2 ma consente reparti a tempo fisso", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <ProductionDepartmentCard
        departments={SAMPLE_DEPARTMENTS}
        onRefresh={onRefresh}
      />
    );

    expect(screen.getByLabelText("Capacità Max per ciclo")).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Nome Reparto"), {
      target: { value: "Bevande" },
    });
    fireEvent.change(screen.getByLabelText("Oppure Tempo Fisso (min)"), {
      target: { value: "2" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Aggiungi Reparto" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/departments",
        expect.objectContaining({
          body: JSON.stringify({
            name: "Bevande",
            maxCapacity: null,
            cycleTimeMinutes: null,
            fixedTimeMinutes: 2,
          }),
        })
      );
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });
  });

  it("chiede conferma prima di eliminare un reparto e chiama DELETE", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <ProductionDepartmentCard
        departments={[SAMPLE_DEPARTMENTS[0]]}
        onRefresh={onRefresh}
      />
    );

    const deleteButtons = screen.getAllByRole("button", { name: "Elimina" });
    fireEvent.click(deleteButtons[0]);

    const confirmBtn = screen.getByRole("button", { name: "Conferma" });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/departments/1",
        expect.objectContaining({ method: "DELETE" })
      );
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });
  });
});