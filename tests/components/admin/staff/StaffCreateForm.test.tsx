//tests/components/admin/staff/StaffCreateForm.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StaffCreateForm } from "../../../../src/components/admin/staff/StaffCreateForm";

describe("StaffCreateForm", () => {
  const onNameChange = vi.fn();
  const onEmailChange = vi.fn();
  const onPhoneChange = vi.fn();
  const onPasswordChange = vi.fn();
  const onRoleChange = vi.fn();
  const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("disabilita l'invio finché i campi obbligatori o la lunghezza password non sono validi", () => {
    render(
      <StaffCreateForm
        name="Mario Rossi"
        email="mario@pizzeria.it"
        phone=""
        password="123"
        role="pizzaiolo"
        submitting={false}
        onNameChange={onNameChange}
        onEmailChange={onEmailChange}
        onPhoneChange={onPhoneChange}
        onPasswordChange={onPasswordChange}
        onRoleChange={onRoleChange}
        onSubmit={onSubmit}
      />
    );

    expect(
      screen.getByRole("button", { name: "Crea Profilo" })
    ).toBeDisabled();
  });

  it("propaga le modifiche ai campi e invia il form quando valido", () => {
    render(
      <StaffCreateForm
        name="Mario Rossi"
        email="mario@pizzeria.it"
        phone="+39 333 0000000"
        password="password123"
        role="pizzaiolo"
        submitting={false}
        onNameChange={onNameChange}
        onEmailChange={onEmailChange}
        onPhoneChange={onPhoneChange}
        onPasswordChange={onPasswordChange}
        onRoleChange={onRoleChange}
        onSubmit={onSubmit}
      />
    );

    fireEvent.change(screen.getByLabelText(/Nome e Cognome/i), {
      target: { value: "Luigi Verdi" },
    });
    expect(onNameChange).toHaveBeenCalledWith("Luigi Verdi");

    fireEvent.change(screen.getByLabelText(/Ruolo \*/i), {
      target: { value: "corriere" },
    });
    expect(onRoleChange).toHaveBeenCalledWith("corriere");

    fireEvent.change(screen.getByLabelText(/Email \*/i), {
      target: { value: "luigi@pizzeria.it" },
    });
    expect(onEmailChange).toHaveBeenCalledWith("luigi@pizzeria.it");

    fireEvent.change(screen.getByLabelText(/^Telefono$/i), {
      target: { value: "+39 333 9999999" },
    });
    expect(onPhoneChange).toHaveBeenCalledWith("+39 333 9999999");

    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: "nuovaPass123" },
    });
    expect(onPasswordChange).toHaveBeenCalledWith("nuovaPass123");

    const submitBtn = screen.getByRole("button", { name: "Crea Profilo" });
    expect(submitBtn).toBeEnabled();
    fireEvent.click(submitBtn);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});