//tests/components/client/ProfilePersonalForm.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ProfilePersonalForm from "../../../src/components/client/profilo/ProfilePersonalForm";

vi.mock(
  "../../../src/components/admin/dati-proprietario/ChangePasswordCard",
  () => ({
    default: ({
      userEmail,
      heading,
    }: {
      userEmail: string;
      heading: string;
    }) => (
      <div data-testid="change-password-card">
        <span>{heading}</span>
        <span>{userEmail}</span>
      </div>
    ),
  })
);

describe("ProfilePersonalForm", () => {
  const onNameChange = vi.fn();
  const onEmailChange = vi.fn();
  const onPhoneChange = vi.fn();
  const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderizza i campi compilati, la card password e notifica le modifiche", () => {
    render(
      <ProfilePersonalForm
        name="Mario Rossi"
        email="mario@example.com"
        phone="+39 333 0000000"
        saving={false}
        onNameChange={onNameChange}
        onEmailChange={onEmailChange}
        onPhoneChange={onPhoneChange}
        onSubmit={onSubmit}
      />
    );

    const nameInput = screen.getByLabelText("Nome e cognome");
    const emailInput = screen.getByLabelText("Email");
    const phoneInput = screen.getByLabelText("Telefono");

    expect(nameInput).toHaveValue("Mario Rossi");
    expect(emailInput).toHaveValue("mario@example.com");
    expect(phoneInput).toHaveValue("+39 333 0000000");
    expect(screen.getByTestId("change-password-card")).toHaveTextContent(
      "mario@example.com"
    );

    fireEvent.change(nameInput, { target: { value: "Luigi Verdi" } });
    fireEvent.change(emailInput, { target: { value: "luigi@example.com" } });
    fireEvent.change(phoneInput, { target: { value: "+39 340 1111111" } });

    expect(onNameChange).toHaveBeenCalledWith("Luigi Verdi");
    expect(onEmailChange).toHaveBeenCalledWith("luigi@example.com");
    expect(onPhoneChange).toHaveBeenCalledWith("+39 340 1111111");

    fireEvent.click(screen.getByRole("button", { name: "Salva modifiche" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("disabilita il pulsante e mostra lo stato di salvataggio quando saving è true", () => {
    render(
      <ProfilePersonalForm
        name="Mario Rossi"
        email="mario@example.com"
        phone=""
        saving={true}
        onNameChange={onNameChange}
        onEmailChange={onEmailChange}
        onPhoneChange={onPhoneChange}
        onSubmit={onSubmit}
      />
    );

    const submitBtn = screen.getByRole("button", { name: "Salvataggio..." });
    expect(submitBtn).toBeDisabled();
    expect(submitBtn).toHaveAttribute("aria-busy", "true");
  });
});