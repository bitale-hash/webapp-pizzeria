//tests/unit/cover-utils.test.ts

import { describe, it, expect } from "vitest";
import { isCoverEntry } from "../../src/util/coverUtils";

describe("coverUtils unit tests", () => {
  it("restituisce false per input null, undefined o non oggetto", () => {
    expect(isCoverEntry(null)).toBe(false);
    expect(isCoverEntry(undefined)).toBe(false);
    expect(isCoverEntry("coperto" as never)).toBe(false);
    expect(isCoverEntry(123 as never)).toBe(false);
  });

  it("riconosce coperto e coperti con maiuscole, spazi e varianti con spazio", () => {
    expect(isCoverEntry({ name: "Coperto" })).toBe(true);
    expect(isCoverEntry({ name: "  COPERTI  " })).toBe(true);
    expect(isCoverEntry({ name: "Coperto adulto" })).toBe(true);
    expect(isCoverEntry({ name: "coperti tavolo 4" })).toBe(true);
  });

  it("dà priorità a product.name rispetto a entry.name", () => {
    expect(
      isCoverEntry({
        name: "Margherita",
        product: { name: "Coperto" },
      })
    ).toBe(true);

    expect(
      isCoverEntry({
        name: "Coperto",
        product: { name: "Margherita" },
      })
    ).toBe(false);
  });

  it("riconosce il coperto dalle note quando il nome è vuoto o 'prodotto'", () => {
    expect(isCoverEntry({ name: "", notes: "Coperto" })).toBe(true);
    expect(isCoverEntry({ name: "  prodotto ", notes: "coperto tavolo" })).toBe(true);
    expect(isCoverEntry({ notes: "Coperto" })).toBe(true);
  });

  it("non marca come coperto prodotti normali o note su altri articoli", () => {
    expect(isCoverEntry({ name: "Margherita", notes: "Coperto con busta" })).toBe(false);
    expect(isCoverEntry({ name: "Diavola", notes: "Senza cipolla" })).toBe(false);
    expect(isCoverEntry({})).toBe(false);
  });
});