//tests/integration/check-duplicate-contact.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { checkDuplicateContact } from "../../src/util/unique-contact";
import { prisma } from "../../src/lib/prisma";

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: vi.fn(),
    },
  },
}));

describe("checkDuplicateContact integration tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocca email già registrata indipendentemente da maiuscole e spazi", async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({ id: "user-1" } as never);

    const res = await checkDuplicateContact({ email: "  CLIENTE@TEST.IT  " });

    expect(res).toEqual({
      field: "email",
      message: "Esiste già un profilo registrato con questa email.",
    });
  });

  it("blocca telefono duplicato cercando tutte le varianti (+39, 39, 0039, locale)", async () => {
    vi.mocked(prisma.user.findFirst)
      .mockResolvedValueOnce(null as never) // email non duplicata
      .mockResolvedValueOnce({ id: "user-2" } as never); // telefono trovato

    const res = await checkDuplicateContact({
      email: "libera@test.it",
      phone: "3331234567",
    });

    expect(res).toEqual({
      field: "phone",
      message: "Questo numero di telefono è già associato a un altro profilo.",
    });

    expect(prisma.user.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          phone: {
            in: expect.arrayContaining([
              "+393331234567",
              "3331234567",
              "393331234567",
              "00393331234567",
            ]),
          },
        }),
      })
    );
  });

  it("esclude l'utente corrente quando viene passato excludeUserId", async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null as never);

    const res = await checkDuplicateContact({
      email: "mio@profilo.it",
      phone: "+393331234567",
      excludeUserId: "user-99",
    });

    expect(res).toBeNull();
    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { not: "user-99" },
        }),
      })
    );
  });
});