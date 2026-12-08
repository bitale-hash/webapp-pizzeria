//tests/components/admin/owner-profile/ChangePasswordCard.test.tsx

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ChangePasswordCard from "../../../../src/components/admin/dati-proprietario/ChangePasswordCard";

describe("ChangePasswordCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mostra l'email dell'utente e valida localmente la corrispondenza delle password prima della chiamata API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<ChangePasswordCard userEmail="admin@pizzeria.it" />);

    expect(screen.getByText("admin@pizzeria.it")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Password attuale/i), {
      target: { value: "vecchia123" },
    });
    fireEvent.change(screen.getByLabelText(/^Nuova password/i), {
      target: { value: "nuova123" },
    });
    fireEvent.change(screen.getByLabelText(/Conferma nuova password/i), {
      target: { value: "diversa123" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Aggiorna password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "La nuova password e la conferma non coincidono."
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("invia la richiesta di cambio password, mostra la conferma e svuota i campi", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        message: "Password aggiornata con successo.",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ChangePasswordCard userEmail="admin@pizzeria.it" />);

    const currentInput = screen.getByLabelText(/Password attuale/i);
    const newInput = screen.getByLabelText(/^Nuova password/i);
    const confirmInput = screen.getByLabelText(/Conferma nuova password/i);

    fireEvent.change(currentInput, { target: { value: "vecchia123" } });
    fireEvent.change(newInput, { target: { value: "nuova123" } });
    fireEvent.change(confirmInput, { target: { value: "nuova123" } });

    fireEvent.click(screen.getByRole("button", { name: "Aggiorna password" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/auth/change-password",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentPassword: "vecchia123",
            newPassword: "nuova123",
            confirmPassword: "nuova123",
          }),
        })
      );
      expect(screen.getByRole("status")).toHaveTextContent(
        "Password aggiornata con successo."
      );
    });

    expect(currentInput).toHaveValue("");
    expect(newInput).toHaveValue("");
    expect(confirmInput).toHaveValue("");
  });
});