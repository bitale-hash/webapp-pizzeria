//tests/components/admin/owner-profile/OwnerProfileSummaryCard.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import OwnerProfileSummaryCard from "../../../../src/components/admin/dati-proprietario/OwnerProfileSummaryCard";
import type { OwnerProfile } from "../../../../src/hooks/useOwnerProfile";

const SAMPLE_PROFILE: OwnerProfile = {
  id: "owner-1",
  firstName: "Mario",
  lastName: "Rossi",
  businessName: "Pizzeria Da Mario S.r.l.",
  vatNumber: "IT01234567890",
  fiscalCode: "RSSMRA80A01L219K",
  address: "Via Roma, 10",
  city: "Taviano",
  postalCode: "73057",
  province: "LE",
  phone: "+39 0833 000000",
  email: "admin@esempio.it",
  pec: "amministrazione@pec.it",
  sdiCode: "0000000",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("OwnerProfileSummaryCard", () => {
  const onRequestDelete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra i dati principali del profilo e attiva la richiesta di eliminazione", () => {
    render(
      <OwnerProfileSummaryCard
        profile={SAMPLE_PROFILE}
        onRequestDelete={onRequestDelete}
      />
    );

    expect(screen.getByText("Mario Rossi")).toBeInTheDocument();
    expect(screen.getByText("Pizzeria Da Mario S.r.l.")).toBeInTheDocument();
    expect(
      screen.getByText("IT01234567890 / RSSMRA80A01L219K")
    ).toBeInTheDocument();
    expect(
      screen.getByText("amministrazione@pec.it / 0000000")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Elimina profilo" }));
    expect(onRequestDelete).toHaveBeenCalledTimes(1);
  });

  it("mostra trattini per i campi fiscali assenti e disabilita il pulsante quando richiesto", () => {
    render(
      <OwnerProfileSummaryCard
        profile={{
          ...SAMPLE_PROFILE,
          vatNumber: null,
          fiscalCode: "",
          pec: null,
          sdiCode: null,
        }}
        disabled
        onRequestDelete={onRequestDelete}
      />
    );

    const dashes = screen.getAllByText("— / —");
    expect(dashes).toHaveLength(2);

    const deleteBtn = screen.getByRole("button", { name: "Elimina profilo" });
    expect(deleteBtn).toBeDisabled();
    fireEvent.click(deleteBtn);
    expect(onRequestDelete).not.toHaveBeenCalled();
  });
});