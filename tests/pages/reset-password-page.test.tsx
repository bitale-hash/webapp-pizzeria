//tests/pages/reset-password-page.test.ts
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ResetPasswordPage from "../../src/app/reset-password/page";

const pushMock = vi.fn();
let mockToken: string | null = "valid-token-123";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
  useSearchParams: () => ({
    get: (key: string) => (key === "token" ? mockToken : null),
  }),
}));

describe("ResetPasswordPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockToken = "valid-token-123";
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("mostra l'avviso di link non valido e disabilita il form se manca il token", () => {
    mockToken = null;

    render(<ResetPasswordPage />);

    expect(
      screen.getByText(/Link non valido: token mancante/i)
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Nuova password/i)).toBeDisabled();
    expect(screen.getByLabelText(/^Conferma nuova password/i)).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Salva nuova password/i })
    ).toBeDisabled();
  });

  it("mostra un errore client-side se le due password non coincidono", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<ResetPasswordPage />);

    fireEvent.change(screen.getByLabelText(/^Nuova password/i), {
      target: { value: "Password123" },
    });
    fireEvent.change(screen.getByLabelText(/^Conferma nuova password/i), {
      target: { value: "Diversa123" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Salva nuova password/i })
    );

    expect(
      await screen.findByText("La nuova password e la conferma non coincidono.")
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("invia la richiesta e reindirizza a /login in caso di successo", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        message: "Password reimpostata con successo. Ora puoi accedere.",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ResetPasswordPage />);

    fireEvent.change(screen.getByLabelText(/^Nuova password/i), {
      target: { value: "NuovaPass123" },
    });
    fireEvent.change(screen.getByLabelText(/^Conferma nuova password/i), {
      target: { value: "NuovaPass123" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Salva nuova password/i })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/auth/reset-password",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            token: "valid-token-123",
            newPassword: "NuovaPass123",
            confirmPassword: "NuovaPass123",
          }),
        })
      );
    });

    expect(
      await screen.findByText(
        "Password reimpostata con successo. Ora puoi accedere."
      )
    ).toBeInTheDocument();

    vi.advanceTimersByTime(1800);
    expect(pushMock).toHaveBeenCalledWith("/login");
  });

  it("mostra l'errore restituito dal backend se il reset fallisce", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        success: false,
        error: "Il link di recupero non è valido o è scaduto.",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ResetPasswordPage />);

    fireEvent.change(screen.getByLabelText(/^Nuova password/i), {
      target: { value: "NuovaPass123" },
    });
    fireEvent.change(screen.getByLabelText(/^Conferma nuova password/i), {
      target: { value: "NuovaPass123" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Salva nuova password/i })
    );

    expect(
      await screen.findByText("Il link di recupero non è valido o è scaduto.")
    ).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });
});