//tests/api/owner-profile.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    findFirst: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    ownerProfile: {
      findFirst: mocks.findFirst,
    },
  },
}));

import { GET } from "../../src/app/api/owner-profile/route";

describe("API GET /api/owner-profile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("restituisce il profilo societario con Cache-Control: no-store", async () => {
    const sampleProfile = {
      businessName: "Pizzeria & Pub Da Cesare S.r.l.",
      vatNumber: "01234567890",
      fiscalCode: "01234567890",
      address: "Via Roma 10",
      city: "Taviano",
      postalCode: "73057",
      province: "LE",
      phone: "+39 0833 000000",
      email: "info@dacesare.it",
      pec: "dacesare@pec.it",
      sdiCode: "0000000",
    };
    mocks.findFirst.mockResolvedValueOnce(sampleProfile);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      success: true,
      profile: sampleProfile,
    });
    expect(mocks.findFirst).toHaveBeenCalledWith({
      orderBy: { createdAt: "asc" },
      select: {
        businessName: true,
        vatNumber: true,
        fiscalCode: true,
        address: true,
        city: true,
        postalCode: true,
        province: true,
        phone: true,
        email: true,
        pec: true,
        sdiCode: true,
      },
    });
  });

  it("restituisce profile: null quando non è presente alcun profilo", async () => {
    mocks.findFirst.mockResolvedValueOnce(null);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      profile: null,
    });
  });

  it("gestisce errori del database con 500 e Cache-Control: no-store", async () => {
    mocks.findFirst.mockRejectedValueOnce(new Error("DB error"));

    const res = await GET();
    expect(res.status).toBe(500);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      success: false,
      error: "Errore caricamento dati societari.",
    });
  });
});