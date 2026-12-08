//tests/components/admin/gestione-avanzata/SectionLoader.test.tsx

import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import SectionLoader from "../../../../src/components/admin/gestione-avanzata/sub-components/SectionLoader";

describe("SectionLoader", () => {
  it("mostra il messaggio predefinito con ruolo status", () => {
    render(<SectionLoader />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Caricamento in corso...");
    expect(status).toHaveAttribute("aria-live", "polite");
  });

  it("mostra un messaggio personalizzato o torna al default se vuoto", () => {
    const { rerender } = render(
      <SectionLoader message="Caricamento statistiche..." />
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Caricamento statistiche..."
    );

    rerender(<SectionLoader message="   " />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Caricamento in corso..."
    );
  });
});