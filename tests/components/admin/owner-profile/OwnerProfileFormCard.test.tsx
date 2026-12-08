//tests/components/admin/owner-profile/OwnerProfileFormCard.test.tsx
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import OwnerProfileFormCard from "../../../../src/components/admin/dati-proprietario/OwnerProfileFormCard";
import {
  EMPTY_OWNER_PROFILE_FORM,
  type OwnerProfile,
} from "../../../../src/hooks/useOwnerProfile";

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

describe("OwnerProfileFormCard", () => {
  const onFieldChange = vi.fn();
  const onReset = vi.fn();
  const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra il pulsante Crea profilo (POST) quando il profilo non esiste e propaga le modifiche", () => {
    render(
      <OwnerProfileFormCard
        profile={null}
        form={{
          ...EMPTY_OWNER_PROFILE_FORM,
          firstName: "Mario",
          lastName: "Rossi",
          businessName: "Pizzeria Da Mario",
        }}
        submitting={false}
        deleting={false}
        onFieldChange={onFieldChange}
        onReset={onReset}
        onSubmit={onSubmit}
      />
    );

    expect(
      screen.getByRole("heading", { name: "Crea Profilo Proprietario" })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Nome titolare/i), {
      target: { name: "firstName", value: "Luigi" },
    });
    expect(onFieldChange).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: "Crea profilo (POST)" })
    );
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("mostra Salva modifiche (PATCH) per un profilo esistente e gestisce il reset", () => {
    render(
      <OwnerProfileFormCard
        profile={SAMPLE_PROFILE}
        form={{
          ...EMPTY_OWNER_PROFILE_FORM,
          firstName: "Mario",
          lastName: "Rossi",
          businessName: "Pizzeria Da Mario S.r.l.",
        }}
        submitting={false}
        deleting={false}
        onFieldChange={onFieldChange}
        onReset={onReset}
        onSubmit={onSubmit}
      />
    );

    expect(
      screen.getByRole("button", { name: "Salva modifiche (PATCH)" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ripristina campi" }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});