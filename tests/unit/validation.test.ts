//tests/unit/validation.test.ts
import { describe, it, expect } from "vitest";
import {
  normalizeEmail,
  validateEmail,
  normalizePhone,
  validatePhone,
  validateName,
  validatePassword,
} from "../../src/lib/validation";

describe("lib/validation - Unit Tests", () => {
  describe("normalizeEmail & validateEmail", () => {
    it("normalizza spazi e maiuscole e accetta email valide", () => {
      expect(normalizeEmail("  Mario.Rossi@Pizzeria.IT  ")).toBe("mario.rossi@pizzeria.it");
      expect(validateEmail("  Mario.Rossi@Pizzeria.IT  ")).toEqual({ valid: true });
    });

    it("rifiuta email vuote, malformate o con dominio non valido", () => {
      expect(validateEmail("   ")).toEqual({
        valid: false,
        error: "L'indirizzo email è obbligatorio.",
      });
      expect(validateEmail("utente@")).toEqual({
        valid: false,
        error: "Inserisci un'email valida (es. nome@dominio.it).",
      });
      expect(validateEmail("utente@localhost")).toEqual({
        valid: false,
        error: "Inserisci un'email valida (es. nome@dominio.it).",
      });
      expect(validateEmail("utente@dominio.it.")).toEqual({
        valid: false,
        error: "Inserisci un'email valida (es. nome@dominio.it).",
      });
    });
  });

  describe("normalizePhone & validatePhone", () => {
    it("normalizza prefissi +39, 00 e cellulari italiani senza prefisso", () => {
      expect(normalizePhone("333 123 4567")).toBe("+393331234567");
      expect(normalizePhone("0039 333-123-4567")).toBe("+393331234567");
      expect(normalizePhone("+39 (333) 123.4567")).toBe("+393331234567");
      expect(normalizePhone("   ")).toBe("");
    });

    it("gestisce opzionalità e validazione del numero di telefono", () => {
      expect(validatePhone("", false)).toEqual({ valid: true });
      expect(validatePhone("", true)).toEqual({
        valid: false,
        error: "Il numero di telefono è obbligatorio.",
      });
      expect(validatePhone("123", false)).toEqual({
        valid: false,
        error: "Inserisci un numero di telefono valido (es. +39 333 1234567).",
      });
      expect(validatePhone("3331234567", true)).toEqual({ valid: true });
    });
  });

  describe("validateName", () => {
    it("accetta nomi validi inclusi accenti, apostrofi e trattini", () => {
      expect(validateName("  Giulia D'Amico-Rossi  ")).toEqual({ valid: true });
    });

    it("rifiuta nomi vuoti, troppo corti, troppo lunghi o con caratteri non validi", () => {
      expect(validateName(" ")).toEqual({
        valid: false,
        error: "Il nome e cognome è obbligatorio.",
      });
      expect(validateName("A")).toEqual({
        valid: false,
        error: "Il nome deve contenere tra 2 e 60 caratteri alfabetici.",
      });
      expect(validateName("Mario123")).toEqual({
        valid: false,
        error: "Il nome deve contenere tra 2 e 60 caratteri alfabetici.",
      });
      expect(validateName("A".repeat(61))).toEqual({
        valid: false,
        error: "Il nome deve contenere tra 2 e 60 caratteri alfabetici.",
      });
    });
  });

  describe("validatePassword", () => {
    it("accetta password valide con almeno 8 caratteri, una lettera e un numero", () => {
      expect(validatePassword("Pizza2026")).toEqual({ valid: true });
    });

    it("rifiuta password troppo corte o senza lettera/numero", () => {
      expect(validatePassword("abc12")).toEqual({
        valid: false,
        error: "La password deve contenere almeno 8 caratteri.",
      });
      expect(validatePassword("solalettere")).toEqual({
        valid: false,
        error: "La password deve includere almeno una lettera e un numero.",
      });
      expect(validatePassword("12345678")).toEqual({
        valid: false,
        error: "La password deve includere almeno una lettera e un numero.",
      });
    });
  });

  it("copre i casi limite, prefissi telefonici e caratteri di controllo / Unicode indesiderati", () => {
    // Email
    expect(validateEmail("utente@.dominio.it").valid).toBe(false);
    expect(validateEmail("utente@test..it").valid).toBe(false);
    expect(validateEmail(`${"a".repeat(250)}@b.it`).valid).toBe(false);
    expect(validateEmail("mario\u200B@test.it").valid).toBe(false);

    // Telefono
    expect(normalizePhone("0044 7123 456789")).toBe("+447123456789");
    expect(normalizePhone("0039 080 1234567")).toBe("+390801234567");
    expect(validatePhone("+39 080 1234567", false).valid).toBe(true);
    expect(normalizePhone("312")).toBe("312");
    expect(validatePhone("312", false).valid).toBe(false);
    expect(validatePhone("0801234567", false).valid).toBe(false);
    expect(validatePhone("+3912345678901234", false).valid).toBe(false);
    expect(validatePhone("+39\x003331234567", false).valid).toBe(false);

    // Nome
    expect(validateName("Al").valid).toBe(true);
    expect(validateName("A".repeat(60)).valid).toBe(true);
    expect(validateName("Niccolò D'Angelo-Verdi").valid).toBe(true);
    expect(validateName("Mario  Rossi").valid).toBe(false);
    expect(validateName("Mario@Rossi").valid).toBe(false);
    expect(validateName("Mario\u0007Rossi").valid).toBe(false);

    // Password
    expect(validatePassword("Abcdef12").valid).toBe(true);
    expect(validatePassword("Abcdef1").valid).toBe(false);
    expect(validatePassword("Pizza2026\u200D").valid).toBe(false);
  });
});