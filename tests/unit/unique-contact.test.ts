//tests/unit/unique-contact.test.ts
import { describe, it, expect } from "vitest";
import {
  normalizeEmail,
  normalizePhone,
  getPhoneLookupVariants,
  handlePrismaUniqueError,
} from "../../src/util/unique-contact";

describe("unique-contact unit tests", () => {
  it("normalizza correttamente l'email", () => {
    expect(normalizeEmail("  Marco.Rossi@Pizzeria.IT  ")).toBe("marco.rossi@pizzeria.it");
  });

  it("normalizza numeri italiani in vari formati verso +39...", () => {
    expect(normalizePhone("3331234567")).toBe("+393331234567");
    expect(normalizePhone("  +39 (333) 123-45-67 ")).toBe("+393331234567");
    expect(normalizePhone("00393331234567")).toBe("+393331234567");
    expect(normalizePhone("393331234567")).toBe("+393331234567");
  });

  it("mantiene prefissi internazionali non italiani", () => {
    expect(normalizePhone("+41 44 123 45 67")).toBe("+41441234567");
    expect(normalizePhone("004915123456789")).toBe("+4915123456789");
  });

  it("restituisce null per valori vuoti o non validi", () => {
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone(undefined)).toBeNull();
    expect(normalizePhone("   ")).toBeNull();
    expect(normalizePhone("+")).toBeNull();
  });

  it("genera tutte le varianti equivalenti per numeri +39", () => {
    const variants = getPhoneLookupVariants("+39 333 123 4567");
    expect(variants).toEqual(
      expect.arrayContaining(["+393331234567", "3331234567", "393331234567", "00393331234567"])
    );
  });

  it("mappa P2002 su phone ed email verso 409 Conflict", async () => {
    const phoneRes = handlePrismaUniqueError({
      code: "P2002",
      meta: { target: ["phone"] },
    });
    expect(phoneRes?.status).toBe(409);
    const phoneBody = await phoneRes!.json();
    expect(phoneBody.field).toBe("phone");

    const emailRes = handlePrismaUniqueError({
      code: "P2002",
      meta: { target: ["email"] },
    });
    expect(emailRes?.status).toBe(409);
    const emailBody = await emailRes!.json();
    expect(emailBody.field).toBe("email");
  });

  it("restituisce null per errori diversi da P2002", () => {
    expect(handlePrismaUniqueError({ code: "P2003" })).toBeNull();
    expect(handlePrismaUniqueError(new Error("errore generico"))).toBeNull();
  });
});