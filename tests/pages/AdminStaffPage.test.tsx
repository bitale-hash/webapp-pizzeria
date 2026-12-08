//tests/pages/AdminStaffPage.test.tsx

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AdminStaffPage from "../../src/app/admin/staff/page";

const INITIAL_MEMBER = {
  id: "staff-1",
  name: "Mario Rossi",
  email: "mario@pizzeria.it",
  role: "pizzaiolo" as const,
  phone: "+39 333 1112233",
  createdAt: "2026-01-10T10:00:00.000Z",
};

describe("AdminStaffPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carica i membri dello staff, crea un nuovo profilo, modifica e conferma eliminazione", async () => {
    const createdMember = {
      id: "staff-2",
      name: "Luigi Verdi",
      email: "luigi@pizzeria.it",
      role: "corriere" as const,
      phone: "+39 333 4445566",
      createdAt: "2026-01-11T10:00:00.000Z",
    };

    const updatedMember = {
      ...INITIAL_MEMBER,
      name: "Mario Rossi Jr",
      role: "cameriere" as const,
    };

    const fetchMock = vi
      .fn()
      .mockImplementation((url: string, init?: RequestInit) => {
        if (url === "/api/admin/staff" && !init?.method) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, staff: [INITIAL_MEMBER] }),
          });
        }
        if (url === "/api/admin/staff" && init?.method === "POST") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, member: createdMember }),
          });
        }
        if (url === "/api/admin/staff/staff-1" && init?.method === "PATCH") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, member: updatedMember }),
          });
        }
        if (url === "/api/admin/staff/staff-1" && init?.method === "DELETE") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true }),
        });
      });

    vi.stubGlobal("fetch", fetchMock);

    render(<AdminStaffPage />);

    expect(await screen.findByText("Mario Rossi")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Nome e Cognome/i), {
      target: { value: "Luigi Verdi" },
    });
    fireEvent.change(screen.getByLabelText(/Ruolo \*/i), {
      target: { value: "corriere" },
    });
    fireEvent.change(screen.getByLabelText(/Email \*/i), {
      target: { value: "luigi@pizzeria.it" },
    });
    fireEvent.change(screen.getByLabelText(/^Telefono$/i), {
      target: { value: "+39 333 4445566" },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: "segreto123" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Crea Profilo" }));

    expect(await screen.findByText("Luigi Verdi")).toBeInTheDocument();

    const editButtons = screen.getAllByRole("button", { name: "Modifica" });
    fireEvent.click(editButtons[1]);

    const editNameInput = screen.getByLabelText("Nome di Mario Rossi");
    fireEvent.change(editNameInput, { target: { value: "Mario Rossi Jr" } });
    fireEvent.click(screen.getByRole("button", { name: "Salva" }));

    expect(await screen.findByText("Mario Rossi Jr")).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole("button", { name: "Elimina" });
    fireEvent.click(deleteButtons[1]);
    fireEvent.click(screen.getByRole("button", { name: "Conferma" }));

    await waitFor(() => {
      expect(screen.queryByText("Mario Rossi Jr")).not.toBeInTheDocument();
    });
  });

  it("mostra un alert in caso di errore durante il caricamento", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        success: false,
        error: "Accesso negato allo staff",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AdminStaffPage />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Accesso negato allo staff"
      );
    });
  });
});