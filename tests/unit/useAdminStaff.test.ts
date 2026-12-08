//tests/unit/useAdminStaff.test.ts

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useAdminStaff, type StaffMember } from "../../src/hooks/useAdminStaff";

const SAMPLE_MEMBER: StaffMember = {
  id: "staff-1",
  name: "Mario Rossi",
  email: "mario@pizzeria.it",
  role: "pizzaiolo",
  phone: "+39 333 1112233",
  createdAt: "2026-01-10T10:00:00.000Z",
};

describe("useAdminStaff", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carica l'elenco iniziale dello staff e imposta error in caso di errore di rete", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, staff: [SAMPLE_MEMBER] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result, unmount } = renderHook(() => useAdminStaff());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.staff).toEqual([SAMPLE_MEMBER]);
    expect(result.current.error).toBeNull();

    unmount();

    const failingFetch = vi.fn().mockRejectedValueOnce(new Error("Network down"));
    vi.stubGlobal("fetch", failingFetch);

    const { result: errResult } = renderHook(() => useAdminStaff());

    await waitFor(() => {
      expect(errResult.current.loading).toBe(false);
    });

    expect(errResult.current.staff).toEqual([]);
    expect(errResult.current.error).toBe("Errore di rete");
  });

  it("crea, modifica ed elimina un membro dello staff aggiornando lo stato", async () => {
    const createdMember: StaffMember = {
      id: "staff-2",
      name: "Luigi Verdi",
      email: "luigi@pizzeria.it",
      role: "corriere",
      phone: "+39 333 4445566",
      createdAt: "2026-01-11T10:00:00.000Z",
    };

    const updatedMember: StaffMember = {
      ...createdMember,
      name: "Luigi Verdi Aggiornato",
      role: "cameriere",
    };

    const fetchMock = vi
      .fn()
      .mockImplementation((url: string, init?: RequestInit) => {
        if (url === "/api/admin/staff" && !init?.method) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, staff: [SAMPLE_MEMBER] }),
          });
        }
        if (url === "/api/admin/staff" && init?.method === "POST") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, member: createdMember }),
          });
        }
        if (url === "/api/admin/staff/staff-2" && init?.method === "PATCH") {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, member: updatedMember }),
          });
        }
        if (url === "/api/admin/staff/staff-2" && init?.method === "DELETE") {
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

    const { result } = renderHook(() => useAdminStaff());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.setName("Luigi Verdi");
      result.current.setEmail("luigi@pizzeria.it");
      result.current.setPhone("+39 333 4445566");
      result.current.setPassword("password123");
      result.current.setRole("corriere");
    });

    await act(async () => {
      await result.current.handleCreate({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent);
    });

    expect(result.current.staff[0]).toEqual(createdMember);
    expect(result.current.name).toBe("");
    expect(result.current.email).toBe("");
    expect(result.current.password).toBe("");

    act(() => {
      result.current.startEdit(createdMember);
    });
    expect(result.current.editingId).toBe("staff-2");

    act(() => {
      result.current.setEditName("Luigi Verdi Aggiornato");
      result.current.setEditRole("cameriere");
      result.current.setEditPassword("nuovaPass123");
    });

    await act(async () => {
      await result.current.handleSaveEdit("staff-2");
    });

    expect(result.current.editingId).toBeNull();
    expect(result.current.staff.find((m) => m.id === "staff-2")).toEqual(
      updatedMember
    );

    act(() => {
      result.current.requestDelete("staff-2");
    });
    expect(result.current.confirmDeleteId).toBe("staff-2");

    await act(async () => {
      await result.current.handleDelete("staff-2");
    });

    expect(result.current.confirmDeleteId).toBeNull();
    expect(
      result.current.staff.some((m) => m.id === "staff-2")
    ).toBe(false);
  });

  it("imposta error se creazione o modifica falliscono lato server", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url: string, init?: RequestInit) => {
        if (url === "/api/admin/staff" && !init?.method) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ success: true, staff: [SAMPLE_MEMBER] }),
          });
        }
        if (url === "/api/admin/staff" && init?.method === "POST") {
          return Promise.resolve({
            ok: false,
            json: async () => ({
              success: false,
              error: "Email già registrata",
            }),
          });
        }
        if (url === "/api/admin/staff/staff-1" && init?.method === "PATCH") {
          return Promise.resolve({
            ok: false,
            json: async () => ({
              success: false,
              error: "Impossibile aggiornare il membro",
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true }),
        });
      });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useAdminStaff());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.setName("Mario Rossi");
      result.current.setEmail("mario@pizzeria.it");
      result.current.setPassword("password123");
    });

    await act(async () => {
      await result.current.handleCreate({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent);
    });

    expect(result.current.error).toBe("Email già registrata");

    act(() => {
      result.current.startEdit(SAMPLE_MEMBER);
      result.current.setEditName("Mario Modificato");
    });

    await act(async () => {
      await result.current.handleSaveEdit("staff-1");
    });

    expect(result.current.error).toBe("Impossibile aggiornare il membro");
  });
});