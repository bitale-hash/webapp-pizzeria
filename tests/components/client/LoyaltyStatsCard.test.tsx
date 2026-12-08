//tests/components/client/LoyaltyStatsCard.test.tsx

import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import LoyaltyStatsCard from "../../../src/components/client/profilo/LoyaltyStatsCard";
import type { ClientProfile } from "../../../src/types/index";

const baseProfile: ClientProfile = {
  id: "usr-1",
  name: "Giulia Verdi",
  email: "giulia@example.com",
  phone: "+39 333 9876543",
  role: "cliente",
  points: 120,
  lastOrderAt: "2026-11-20T19:30:00.000Z",
  createdAt: "2025-03-10T12:00:00.000Z",
  coupons: [],
} as unknown as ClientProfile;

describe("LoyaltyStatsCard", () => {
  it("mostra punti disponibili, date formattate e ruolo del profilo", () => {
    render(<LoyaltyStatsCard profile={baseProfile} />);

    expect(screen.getByText("Fedeltà & Attività")).toBeInTheDocument();
    expect(screen.getByText("Punti disponibili")).toBeInTheDocument();
    expect(screen.getByText("120 pt")).toBeInTheDocument();
    expect(screen.getByText("Ultimo ordine")).toBeInTheDocument();
    expect(screen.getByText("cliente")).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(baseProfile.createdAt.slice(0, 4)))
    ).toBeInTheDocument();
  });

  it("normalizza punti negativi o non numerici a 0 pt e usa il fallback ruolo", () => {
    const malformedProfile = {
      ...baseProfile,
      points: Number.NaN,
      role: "",
    } as unknown as ClientProfile;

    render(<LoyaltyStatsCard profile={malformedProfile} />);

    expect(screen.getByText("0 pt")).toBeInTheDocument();
    expect(screen.getByText("Cliente")).toBeInTheDocument();
  });
});