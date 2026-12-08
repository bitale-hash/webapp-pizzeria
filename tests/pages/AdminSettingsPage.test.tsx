//tests/pages/AdminSettingsPage.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import AdminSettingsPage from "../../src/app/admin/settings/page";
import { DEFAULT_DAY_SCHEDULE } from "../../src/components/admin/settings/OpeningHoursCard";

const mocks = vi.hoisted(() => ({
  useAdminSettings: vi.fn(),
  handleDayChange: vi.fn(),
  handleOrderTypeChange: vi.fn(),
  setCompletedOrdersRetentionDays: vi.fn(),
  fetchDepartments: vi.fn(),
  closeModal: vi.fn(),
  handleSave: vi.fn((e: React.FormEvent) => e.preventDefault()),
}));

vi.mock("../../src/hooks/useAdminSettings", () => ({
  useAdminSettings: () => mocks.useAdminSettings(),
}));

vi.mock(
  "../../src/components/admin/settings/OpeningHoursCard",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../src/components/admin/settings/OpeningHoursCard")
      >();
    return {
      ...actual,
      default: () => <div data-testid="opening-hours-card">Orari</div>,
    };
  }
);

vi.mock(
  "../../src/components/admin/settings/ProductionDepartmentCard",
  () => ({
    default: () => <div data-testid="departments-card">Reparti</div>,
  })
);

vi.mock(
  "../../src/components/admin/settings/CompletedOrdersCleanupCard",
  () => ({
    default: () => <div data-testid="cleanup-card">Pulizia</div>,
  })
);

vi.mock("../../src/components/admin/settings/OrderTypesManager", () => ({
  default: () => <div data-testid="order-types-card">Tipi ordine</div>,
}));

vi.mock("../../src/components/ConfirmModal", () => ({
  default: ({
    isOpen,
    title,
    message,
    onConfirm,
  }: {
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }) =>
    isOpen ? (
      <div role="dialog">
        <h3>{title}</h3>
        <p>{message}</p>
        <button type="button" onClick={onConfirm}>
          Capito
        </button>
      </div>
    ) : null,
}));

describe("AdminSettingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra lo stato di caricamento quando loading è true", () => {
    mocks.useAdminSettings.mockReturnValue({
      completedOrdersRetentionDays: 7,
      setCompletedOrdersRetentionDays: mocks.setCompletedOrdersRetentionDays,
      departments: [],
      orderTypes: {
        enableCounterPickup: true,
        enableTableService: true,
        enableDelivery: true,
        tableServiceFee: 1.5,
        deliveryFee: 2.5,
        minDeliveryOrder: 15,
        totalTables: 20,
        maxDeliveryDistance: 5,
      },
      schedule: { monday: { ...DEFAULT_DAY_SCHEDULE } },
      saving: false,
      loading: true,
      modalConfig: { isOpen: false, title: "", message: "" },
      fetchDepartments: mocks.fetchDepartments,
      handleDayChange: mocks.handleDayChange,
      handleOrderTypeChange: mocks.handleOrderTypeChange,
      closeModal: mocks.closeModal,
      handleSave: mocks.handleSave,
    });

    render(<AdminSettingsPage />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Caricamento impostazioni in corso..."
    );
  });

  it("renderizza tutte le card, gestisce il salvataggio e la modale di conferma", () => {
    mocks.useAdminSettings.mockReturnValue({
      completedOrdersRetentionDays: 30,
      setCompletedOrdersRetentionDays: mocks.setCompletedOrdersRetentionDays,
      departments: [{ id: 1, name: "Forno" }],
      orderTypes: {
        enableCounterPickup: true,
        enableTableService: true,
        enableDelivery: true,
        tableServiceFee: 1.5,
        deliveryFee: 2.5,
        minDeliveryOrder: 15,
        totalTables: 20,
        maxDeliveryDistance: 5,
      },
      schedule: { monday: { ...DEFAULT_DAY_SCHEDULE } },
      saving: false,
      loading: false,
      modalConfig: {
        isOpen: true,
        title: "Salvataggio completato",
        message: "Tutte le impostazioni sono state salvate con successo!",
        variant: "primary",
      },
      fetchDepartments: mocks.fetchDepartments,
      handleDayChange: mocks.handleDayChange,
      handleOrderTypeChange: mocks.handleOrderTypeChange,
      closeModal: mocks.closeModal,
      handleSave: mocks.handleSave,
    });

    render(<AdminSettingsPage />);

    expect(screen.getByTestId("opening-hours-card")).toBeInTheDocument();
    expect(screen.getByTestId("departments-card")).toBeInTheDocument();
    expect(screen.getByTestId("cleanup-card")).toBeInTheDocument();
    expect(screen.getByTestId("order-types-card")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Salva Tutte le Modifiche" })
    );
    expect(mocks.handleSave).toHaveBeenCalledTimes(1);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Salvataggio completato");

    fireEvent.click(screen.getByRole("button", { name: "Capito" }));
    expect(mocks.closeModal).toHaveBeenCalledTimes(1);
  });
});