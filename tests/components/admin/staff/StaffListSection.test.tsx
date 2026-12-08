//tests/components/admin/staff/StaffListSection.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StaffListSection } from "../../../../src/components/admin/staff/StaffListSection";
import type { StaffMember } from "../../../../src/hooks/useAdminStaff";

const MEMBERS: StaffMember[] = [
  {
    id: "m-1",
    name: "Anna Bianchi",
    email: "anna@pizzeria.it",
    role: "cameriere",
    phone: "+39 333 1112233",
    createdAt: "2026-01-10T10:00:00.000Z",
  },
];

describe("StaffListSection", () => {
  const callbacks = {
    onEditNameChange: vi.fn(),
    onEditRoleChange: vi.fn(),
    onEditPhoneChange: vi.fn(),
    onEditPasswordChange: vi.fn(),
    onStartEdit: vi.fn(),
    onCancelEdit: vi.fn(),
    onSaveEdit: vi.fn(),
    onRequestDelete: vi.fn(),
    onCancelDelete: vi.fn(),
    onConfirmDelete: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra lo stato di caricamento e il messaggio quando la lista è vuota", () => {
    const { rerender } = render(
      <StaffListSection
        staff={[]}
        loading={true}
        editingId={null}
        editName=""
        editRole="pizzaiolo"
        editPhone=""
        editPassword=""
        savingEditId={null}
        confirmDeleteId={null}
        deletingId={null}
        {...callbacks}
      />
    );

    expect(screen.getByRole("status")).toHaveTextContent("Caricamento...");

    rerender(
      <StaffListSection
        staff={[]}
        loading={false}
        editingId={null}
        editName=""
        editRole="pizzaiolo"
        editPhone=""
        editPassword=""
        savingEditId={null}
        confirmDeleteId={null}
        deletingId={null}
        {...callbacks}
      />
    );

    expect(
      screen.getByText("Nessun profilo staff presente.")
    ).toBeInTheDocument();
  });

  it("gestisce modifica inline e conferma eliminazione di un membro", () => {
    const { rerender } = render(
      <StaffListSection
        staff={MEMBERS}
        loading={false}
        editingId={null}
        editName=""
        editRole="cameriere"
        editPhone=""
        editPassword=""
        savingEditId={null}
        confirmDeleteId={null}
        deletingId={null}
        {...callbacks}
      />
    );

    expect(screen.getByText("Anna Bianchi")).toBeInTheDocument();
    expect(screen.getByText("Cameriere")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Modifica" }));
    expect(callbacks.onStartEdit).toHaveBeenCalledWith(MEMBERS[0]);

    fireEvent.click(screen.getByRole("button", { name: "Elimina" }));
    expect(callbacks.onRequestDelete).toHaveBeenCalledWith("m-1");

    rerender(
      <StaffListSection
        staff={MEMBERS}
        loading={false}
        editingId="m-1"
        editName="Anna Bianchi"
        editRole="cameriere"
        editPhone="+39 333 1112233"
        editPassword=""
        savingEditId={null}
        confirmDeleteId={null}
        deletingId={null}
        {...callbacks}
      />
    );

    fireEvent.change(screen.getByLabelText("Nome di Anna Bianchi"), {
      target: { value: "Anna Bianchi Modificata" },
    });
    expect(callbacks.onEditNameChange).toHaveBeenCalledWith(
      "Anna Bianchi Modificata"
    );

    fireEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(callbacks.onSaveEdit).toHaveBeenCalledWith("m-1");

    rerender(
      <StaffListSection
        staff={MEMBERS}
        loading={false}
        editingId={null}
        editName=""
        editRole="cameriere"
        editPhone=""
        editPassword=""
        savingEditId={null}
        confirmDeleteId="m-1"
        deletingId={null}
        {...callbacks}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Conferma" }));
    expect(callbacks.onConfirmDelete).toHaveBeenCalledWith("m-1");
  });
});