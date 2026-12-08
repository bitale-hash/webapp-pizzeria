//tests/pages/AdminOwnerProfilePage.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import AdminOwnerProfilePage from "../../src/app/admin/owner-profile/page";
import { EMPTY_OWNER_PROFILE_FORM } from "../../src/hooks/useOwnerProfile";

const mocks = vi.hoisted(() => ({
  useOwnerProfile: vi.fn(),
  handleFieldChange: vi.fn(),
  handleResetForm: vi.fn(),
  handleSubmit: vi.fn((e: React.FormEvent) => e.preventDefault()),
  handleDelete: vi.fn(),
  openDeleteModal: vi.fn(),
  closeDeleteModal: vi.fn(),
}));

vi.mock("../../src/hooks/useOwnerProfile", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../src/hooks/useOwnerProfile")>();
  return {
    ...actual,
    useOwnerProfile: () => mocks.useOwnerProfile(),
  };
});

vi.mock(
  "../../src/components/admin/dati-proprietario/OwnerProfileSummaryCard",
  () => ({
    default: ({
      profile,
      onRequestDelete,
    }: {
      profile: { businessName: string };
      onRequestDelete: () => void;
    }) => (
      <div data-testid="summary-card">
        <span>{profile.businessName}</span>
        <button type="button" onClick={onRequestDelete}>
          Apri eliminazione
        </button>
      </div>
    ),
  })
);

vi.mock(
  "../../src/components/admin/dati-proprietario/OwnerProfileFormCard",
  () => ({
    default: ({ onSubmit }: { onSubmit: (e: React.FormEvent) => void }) => (
      <form onSubmit={onSubmit} data-testid="form-card">
        <button type="submit">Salva da form</button>
      </form>
    ),
  })
);

vi.mock(
  "../../src/components/admin/dati-proprietario/ChangePasswordCard",
  () => ({
    default: ({ userEmail }: { userEmail?: string | null }) => (
      <div data-testid="password-card">{userEmail ?? "nessuna-email"}</div>
    ),
  })
);

vi.mock(
  "../../src/components/admin/dati-proprietario/DeleteOwnerProfileModal",
  () => ({
    default: ({
      isOpen,
      onConfirm,
      onCancel,
    }: {
      isOpen: boolean;
      onConfirm: () => void;
      onCancel: () => void;
    }) =>
      isOpen ? (
        <div role="dialog">
          <button type="button" onClick={onConfirm}>
            Conferma eliminazione modale
          </button>
          <button type="button" onClick={onCancel}>
            Chiudi modale
          </button>
        </div>
      ) : null,
  })
);

describe("AdminOwnerProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra lo stato di caricamento finché authChecking o loading è attivo", () => {
    mocks.useOwnerProfile.mockReturnValue({
      authChecking: true,
      loading: true,
      submitting: false,
      deleting: false,
      adminEmail: null,
      profile: null,
      form: EMPTY_OWNER_PROFILE_FORM,
      errorMsg: null,
      successMsg: null,
      showDeleteModal: false,
      handleFieldChange: mocks.handleFieldChange,
      handleResetForm: mocks.handleResetForm,
      handleSubmit: mocks.handleSubmit,
      handleDelete: mocks.handleDelete,
      openDeleteModal: mocks.openDeleteModal,
      closeDeleteModal: mocks.closeDeleteModal,
    });

    render(<AdminOwnerProfilePage />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Caricamento dati proprietario e fiscali..."
    );
  });

  it("renderizza riepilogo, form, cambio password, messaggi e modale di eliminazione", () => {
    mocks.useOwnerProfile.mockReturnValue({
      authChecking: false,
      loading: false,
      submitting: false,
      deleting: false,
      adminEmail: "admin@pizzeria.it",
      profile: {
        id: "owner-1",
        firstName: "Mario",
        lastName: "Rossi",
        businessName: "Pizzeria Da Mario S.r.l.",
      },
      form: EMPTY_OWNER_PROFILE_FORM,
      errorMsg: "Attenzione: errore di test",
      successMsg: "Operazione completata",
      showDeleteModal: true,
      handleFieldChange: mocks.handleFieldChange,
      handleResetForm: mocks.handleResetForm,
      handleSubmit: mocks.handleSubmit,
      handleDelete: mocks.handleDelete,
      openDeleteModal: mocks.openDeleteModal,
      closeDeleteModal: mocks.closeDeleteModal,
    });

    render(<AdminOwnerProfilePage />);

    expect(
      screen.getByRole("heading", { name: /Dati Proprietario/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Configurato")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Attenzione: errore di test"
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Operazione completata"
    );
    expect(screen.getByTestId("password-card")).toHaveTextContent(
      "admin@pizzeria.it"
    );

    fireEvent.click(screen.getByRole("button", { name: "Apri eliminazione" }));
    expect(mocks.openDeleteModal).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Salva da form" }));
    expect(mocks.handleSubmit).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: "Conferma eliminazione modale" })
    );
    expect(mocks.handleDelete).toHaveBeenCalledTimes(1);
  });
});