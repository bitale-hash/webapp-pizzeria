//tests/pages/ClientProfilePage.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ClientProfilePage from "../../src/app/client/profilo/page";
import { useClientProfile } from "../../src/hooks/useClientProfile";

const mocks = vi.hoisted(() => ({
  useClientProfile: vi.fn(),
  setName: vi.fn(),
  setEmail: vi.fn(),
  setPhone: vi.fn(),
  setCouponFilter: vi.fn(),
  handleSaveProfile: vi.fn((e: React.FormEvent) => e.preventDefault()),
  handleRedeemCoupon: vi.fn(),
  handleCopyCode: vi.fn(),
}));

vi.mock("../../src/hooks/useClientProfile", () => ({
  useClientProfile: () => mocks.useClientProfile(),
}));

vi.mock("../../src/components/client/profilo/ProfilePersonalForm", () => ({
  default: ({
    name,
    onSubmit,
  }: {
    name: string;
    onSubmit: (e: React.FormEvent) => void;
  }) => (
    <form onSubmit={onSubmit} data-testid="profile-form">
      <span>{name}</span>
      <button type="submit">Salva profilo</button>
    </form>
  ),
}));

vi.mock("../../src/components/client/profilo/LoyaltyStatsCard", () => ({
  default: ({ profile }: { profile: { points: number } }) => (
    <div data-testid="loyalty-card">{profile.points} pt</div>
  ),
}));

vi.mock("../../src/components/client/profilo/RewardStoreSection", () => ({
  default: ({ onRedeem }: { onRedeem: (id: string) => void }) => (
    <button type="button" onClick={() => onRedeem("tpl-1")}>
      Riscatta premio
    </button>
  ),
}));

vi.mock("../../src/components/client/profilo/MyCouponsSection", () => ({
  default: ({ onCopyCode }: { onCopyCode: (code: string) => void }) => (
    <button type="button" onClick={() => onCopyCode("PIZZA5")}>
      Copia coupon
    </button>
  ),
}));

const baseState = {
  profile: {
    id: "1",
    name: "Giulia Verdi",
    email: "giulia@example.com",
    phone: "",
    role: "cliente",
    points: 80,
    lastOrderAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    coupons: [],
  },
  rewardTemplates: [],
  name: "Giulia Verdi",
  setName: mocks.setName,
  email: "giulia@example.com",
  setEmail: mocks.setEmail,
  phone: "",
  setPhone: mocks.setPhone,
  loading: false,
  saving: false,
  redeemingId: null,
  copiedCode: null,
  couponFilter: "all" as const,
  setCouponFilter: mocks.setCouponFilter,
  errorMsg: null,
  successMsg: null,
  allCoupons: [],
  usedCoupons: [],
  unusedCoupons: [],
  filteredCoupons: [],
  handleSaveProfile: mocks.handleSaveProfile,
  handleRedeemCoupon: mocks.handleRedeemCoupon,
  handleCopyCode: mocks.handleCopyCode,
};

describe("ClientProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useClientProfile.mockReturnValue({ ...baseState });
  });

  it("mostra lo stato di caricamento accessibile quando loading è true", () => {
    mocks.useClientProfile.mockReturnValue({
      ...baseState,
      loading: true,
    });

    render(<ClientProfilePage />);
    expect(screen.getByRole("status")).toHaveTextContent(
      /Caricamento dati profilo/i
    );
  });

  it("mostra il messaggio di errore o successo e inoltra le azioni alle sezioni", () => {
    mocks.useClientProfile.mockReturnValue({
      ...baseState,
      errorMsg: "Errore di test",
      successMsg: "Operazione completata",
    });

    render(<ClientProfilePage />);

    expect(screen.getByRole("alert")).toHaveTextContent("Errore di test");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Operazione completata"
    );
    expect(screen.getByTestId("loyalty-card")).toHaveTextContent("80 pt");

    fireEvent.click(screen.getByRole("button", { name: "Salva profilo" }));
    expect(mocks.handleSaveProfile).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Riscatta premio" }));
    expect(mocks.handleRedeemCoupon).toHaveBeenCalledWith("tpl-1");

    fireEvent.click(screen.getByRole("button", { name: "Copia coupon" }));
    expect(mocks.handleCopyCode).toHaveBeenCalledWith("PIZZA5");
  });

  it("mostra il fallback quando il profilo non è presente", () => {
    mocks.useClientProfile.mockReturnValue({
      ...baseState,
      profile: null,
    });

    render(<ClientProfilePage />);
    expect(
      screen.getByText("Nessun profilo cliente trovato.")
    ).toBeInTheDocument();
  });
});