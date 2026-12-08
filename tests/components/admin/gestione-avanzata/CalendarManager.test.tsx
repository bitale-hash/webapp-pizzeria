//tests/components/admin/gestione-avanzata/CalendarManager.test.tsx

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CalendarManager from "../../../../src/components/admin/gestione-avanzata/CalendarManager";

describe("CalendarManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mostra il caricamento, apre la modale su un giorno e salva la modifica", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url: string, init?: RequestInit) => {
        if (url === "/api/calendar" && init?.method === "POST") {
          const body = JSON.parse(String(init.body));
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, exception: body }),
          });
        }
        if (url === "/api/calendar") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, exceptions: [] }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, settings: {} }),
        });
      });

    vi.stubGlobal("fetch", fetchMock);

    render(<CalendarManager />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Caricamento calendario..."
    );

    const dayButtons = await screen.findAllByRole("button", {
      name: /\d+ .+: (Aperto|Chiuso)/,
    });
    expect(dayButtons.length).toBeGreaterThanOrEqual(28);

    fireEvent.click(dayButtons[0]);

    expect(
      screen.getByRole("dialog", { name: /Configura Giorno:/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Salva Modifiche" }));

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: /Configura Giorno:/i })
      ).not.toBeInTheDocument();
    });
  });

  it("mostra un alert in caso di errore di rete nel salvataggio", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url: string, init?: RequestInit) => {
        if (url === "/api/calendar" && init?.method === "POST") {
          return Promise.reject(new Error("Connessione persa"));
        }
        if (url === "/api/calendar") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, exceptions: [] }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, settings: {} }),
        });
      });

    vi.stubGlobal("fetch", fetchMock);

    render(<CalendarManager />);

    const dayButtons = await screen.findAllByRole("button", {
      name: /\d+ .+: (Aperto|Chiuso)/,
    });
    fireEvent.click(dayButtons[0]);
    fireEvent.click(screen.getByRole("button", { name: "Salva Modifiche" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Connessione persa"
    );
  });
});