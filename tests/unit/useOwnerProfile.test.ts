//tests/unit/useOwnerProfile.test.ts
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useOwnerProfile } from "../../src/hooks/useOwnerProfile";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refreshUser: vi.fn(),
}));

vi.mock("../../src/context/AuthContext", () => ({
  useAuth: () => ({
    refreshUser: mocks.refreshUser,
  }),
}));

const stableRouter = {
  replace: mocks.replace,
};

vi.mock("next/navigation", () => ({
  useRouter: () => stableRouter,
}));

const SAMPLE_PROFILE = {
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

describe("useOwnerProfile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.refreshUser.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reindirizza a /login se l'utente non è autenticato", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ user: null }),
      })
    );

    renderHook(() => useOwnerProfile());

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/login");
    });
  });

  it("carica il profilo admin, aggiorna con PATCH ed elimina il profilo", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          user: { id: "u-1", role: "admin", email: "owner@pizzeria.it" },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          profile: SAMPLE_PROFILE,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          profile: { ...SAMPLE_PROFILE, businessName: "Da Mario Nuova" },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      })
      .mockResolvedValue({
        ok: true,
        json: async () => ({ success: true }),
      });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useOwnerProfile());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.profile?.businessName).toBe("Pizzeria Da Mario S.r.l.");
    expect(result.current.adminEmail).toBe("owner@pizzeria.it");

    act(() => {
      result.current.handleFieldChange({
        target: { name: "businessName", value: "  Da Mario Nuova  " },
      } as React.ChangeEvent<HTMLInputElement>);
    });

    await act(async () => {
      await result.current.handleSubmit({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent);
    });

    const patchCall = fetchMock.mock.calls.find(
      ([url]) => url === "/api/admin/owner-profile/owner-1"
    );
    expect(patchCall).toBeDefined();
    expect(patchCall?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(patchCall?.[1]?.body))).toEqual({
      firstName: "Mario",
      lastName: "Rossi",
      businessName: "Da Mario Nuova",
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
    });
    expect(result.current.successMsg).toBe(
      "Dati proprietario e fiscali aggiornati con successo."
    );

    await act(async () => {
      await result.current.handleDelete();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/owner-profile/owner-1",
      expect.objectContaining({ method: "DELETE" })
    );
    expect(result.current.profile).toBeNull();
    expect(result.current.successMsg).toBe("Profilo proprietario eliminato.");
  });
});