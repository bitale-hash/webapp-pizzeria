//tests/unit/prisma-singleton.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const prismaClientConstructorMock = vi.fn();

vi.mock("@prisma/client", () => {
  return {
    PrismaClient: class {
      options: unknown;
      constructor(options?: unknown) {
        this.options = options;
        prismaClientConstructorMock(options);
      }
    },
  };
});

describe("lib/prisma - Singleton", () => {
  const globalRef = global as unknown as { prisma?: unknown };

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    delete globalRef.prisma;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    delete globalRef.prisma;
  });

  it("crea un'istanza PrismaClient con log ['query', 'error', 'warn'] in development e la salva su global", async () => {
    vi.stubEnv("NODE_ENV", "development");

    const { prisma } = await import("../../src/lib/prisma");

    expect(prisma).toBeDefined();
    expect(prismaClientConstructorMock).toHaveBeenCalledTimes(1);
    expect(prismaClientConstructorMock).toHaveBeenCalledWith({
      log: ["query", "error", "warn"],
    });
    expect(globalRef.prisma).toBe(prisma);
  });

  it("crea un'istanza PrismaClient con soli log ['error'] fuori da development", async () => {
    vi.stubEnv("NODE_ENV", "test");

    const { prisma } = await import("../../src/lib/prisma");

    expect(prisma).toBeDefined();
    expect(prismaClientConstructorMock).toHaveBeenCalledTimes(1);
    expect(prismaClientConstructorMock).toHaveBeenCalledWith({
      log: ["error"],
    });
    expect(globalRef.prisma).toBe(prisma);
  });

  it("riutilizza l'istanza già presente su globalForPrisma", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const existingInstance = { mocked: true };
    globalRef.prisma = existingInstance;

    const { prisma } = await import("../../src/lib/prisma");

    expect(prisma).toBe(existingInstance);
    expect(prismaClientConstructorMock).not.toHaveBeenCalled();
  });
});