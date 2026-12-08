//tests/components/admin/settings/CompletedOrdersCleanupCard.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CompletedOrdersCleanupCard from "../../../../src/components/admin/settings/CompletedOrdersCleanupCard";

describe("CompletedOrdersCleanupCard", () => {
  const setRetentionDays = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra il valore corrente e propaga un nuovo numero di giorni valido", () => {
    render(
      <CompletedOrdersCleanupCard
        retentionDays={30}
        setRetentionDays={setRetentionDays}
      />
    );

    const input = screen.getByLabelText(/Tempo di conservazione:/i);
    expect(input).toHaveValue(30);

    fireEvent.change(input, { target: { value: "90" } });
    expect(setRetentionDays).toHaveBeenCalledWith(90);
  });

  it("vincola il valore tra 1 e 1825 e gestisce input non validi o vuoti", () => {
    render(
      <CompletedOrdersCleanupCard
        retentionDays={30}
        setRetentionDays={setRetentionDays}
      />
    );

    const input = screen.getByLabelText(/Tempo di conservazione:/i);

    fireEvent.change(input, { target: { value: "0" } });
    expect(setRetentionDays).toHaveBeenLastCalledWith(1);

    fireEvent.change(input, { target: { value: "5000" } });
    expect(setRetentionDays).toHaveBeenLastCalledWith(1825);

    fireEvent.change(input, { target: { value: "45.8" } });
    expect(setRetentionDays).toHaveBeenLastCalledWith(45);

    fireEvent.change(input, { target: { value: "" } });
    expect(setRetentionDays).toHaveBeenLastCalledWith(1);
  });
});