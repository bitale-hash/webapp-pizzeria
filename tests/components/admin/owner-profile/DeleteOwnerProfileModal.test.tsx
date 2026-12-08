//tests/components/admin/owner-profile/DeleteOwnerProfileModal.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DeleteOwnerProfileModal from "../../../../src/components/admin/dati-proprietario/DeleteOwnerProfileModal";

describe("DeleteOwnerProfileModal", () => {
  const onCancel = vi.fn();
  const onConfirm = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("non renderizza nulla quando isOpen è false", () => {
    render(
      <DeleteOwnerProfileModal
        isOpen={false}
        businessName="Pizzeria Da Mario"
        deleting={false}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("mostra il nome attività, gestisce annulla, Escape e conferma eliminazione", () => {
    render(
      <DeleteOwnerProfileModal
        isOpen
        businessName="Pizzeria Da Mario S.r.l."
        deleting={false}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "Conferma eliminazione" });
    expect(dialog).toHaveTextContent(
      "Vuoi davvero eliminare i dati del proprietario (Pizzeria Da Mario S.r.l.)?"
    );

    fireEvent.click(screen.getByRole("button", { name: "Annulla" }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: "Elimina" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("disabilita i pulsanti e blocca Escape durante l'eliminazione in corso", () => {
    render(
      <DeleteOwnerProfileModal
        isOpen
        businessName="Pizzeria Da Mario S.r.l."
        deleting
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );

    const cancelBtn = screen.getByRole("button", { name: "Annulla" });
    const deleteBtn = screen.getByRole("button", { name: "Eliminazione..." });

    expect(cancelBtn).toBeDisabled();
    expect(deleteBtn).toBeDisabled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).not.toHaveBeenCalled();
  });
});