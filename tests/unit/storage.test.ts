//tests/unit/storage.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const sendMock = vi.fn();
const s3ClientConstructorMock = vi.fn();

vi.mock("@aws-sdk/client-s3", () => {
  return {
    S3Client: class {
      constructor(config: unknown) {
        s3ClientConstructorMock(config);
      }
      send = sendMock;
    },
    PutObjectCommand: class {
      input: unknown;
      constructor(input: unknown) {
        this.input = input;
      }
    },
  };
});

import {
  uploadBufferToStorage,
  uploadFileToStorage,
  resolveFileExtension,
} from "../../src/lib/storage";

const VALID_ENV = {
  S3_ENDPOINT: "https://s3.example.com",
  S3_REGION: "eu-south-1",
  S3_ACCESS_KEY_ID: "test-key",
  S3_SECRET_ACCESS_KEY: "test-secret",
  S3_BUCKET_NAME: "pizzeria-bucket",
  S3_PUBLIC_URL: "https://cdn.pizzeria.it/",
};

describe("lib/storage - Unit Tests", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv, ...VALID_ENV };
    sendMock.mockResolvedValue({});
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("carica un buffer valido su S3 e restituisce l'URL pubblico senza slash finale duplicato", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1700000000000);

    const buf = Buffer.from("fake-image-bytes");
    const url = await uploadBufferToStorage({
      buffer: buf,
      contentType: "image/png",
      originalName: "margherita.png",
      folder: "prodotti",
    });

    expect(url).toMatch(
      /^https:\/\/cdn\.pizzeria\.it\/prodotti\/1700000000000-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/i
    );
    expect(s3ClientConstructorMock).toHaveBeenCalledWith({
      region: "eu-south-1",
      endpoint: "https://s3.example.com",
      credentials: {
        accessKeyId: "test-key",
        secretAccessKey: "test-secret",
      },
    });
    expect(sendMock).toHaveBeenCalledTimes(1);
    const commandArg = sendMock.mock.calls[0][0] as { input: Record<string, unknown> };
    expect(commandArg.input).toMatchObject({
      Bucket: "pizzeria-bucket",
      ContentType: "image/png",
    });
    expect(String(commandArg.input.Key)).toMatch(
      /^prodotti\/1700000000000-[0-9a-f-]{36}\.png$/i
    );
  });

  it("converte e carica correttamente un oggetto File tramite uploadFileToStorage", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1700000000123);

    const fakeFile = {
      name: "logo.webp",
      type: "image/webp",
      arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
    } as unknown as File;

    const url = await uploadFileToStorage(fakeFile, "chi-siamo");

    expect(url).toMatch(
      /^https:\/\/cdn\.pizzeria\.it\/chi-siamo\/1700000000123-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/i
    );
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it("sanitizza tag script e handler inline negli SVG prima dell'upload", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1700000000999);
    vi.spyOn(crypto, "randomUUID").mockReturnValue("99999999-8888-7777-6666-555555555555");

    const dirtySvg = Buffer.from(
      `<svg onload="alert(1)"><script>steal()</script><circle cx="10" cy="10" r="5" /></svg>`
    );

    await uploadBufferToStorage({
      buffer: dirtySvg,
      contentType: "image/svg+xml",
      originalName: "logo.svg",
      folder: "chi-siamo",
    });

    const commandArg = sendMock.mock.calls[0][0] as { input: { Body: Buffer } };
    const uploadedText = commandArg.input.Body.toString("utf8");
    expect(uploadedText).not.toContain("<script");
    expect(uploadedText).not.toMatch(/onload=/i);
    expect(uploadedText).toContain("<circle");
  });

  it("risolve correttamente l'estensione da mimeType o nome file di fallback", () => {
    expect(resolveFileExtension("qualcosa.txt", "image/jpeg")).toBe("jpg");
    expect(resolveFileExtension("foto_finale.PNG", "application/octet-stream")).toBe("png");
    expect(resolveFileExtension("senza-estensione", "application/octet-stream")).toBe("bin");
    expect(resolveFileExtension(".hidden", "application/octet-stream")).toBe("bin");
  });

  it("rifiuta MIME type non supportati, file vuoti o file oltre i 5 MB", async () => {
    await expect(
      uploadBufferToStorage({
        buffer: Buffer.from("hello"),
        contentType: "application/pdf",
        folder: "prodotti",
      })
    ).rejects.toThrow("Formato immagine non supportato: application/pdf");

    await expect(
      uploadBufferToStorage({
        buffer: Buffer.alloc(0),
        contentType: "image/jpeg",
        folder: "prodotti",
      })
    ).rejects.toThrow("Il file è vuoto.");

    const tooLarge = Buffer.alloc(5 * 1024 * 1024 + 1);
    await expect(
      uploadBufferToStorage({
        buffer: tooLarge,
        contentType: "image/jpeg",
        folder: "qr",
      })
    ).rejects.toThrow("Il file supera la dimensione massima consentita (5 MB).");

    expect(sendMock).not.toHaveBeenCalled();
  });

  it("lancia errore se mancano le variabili d'ambiente S3 o bucket/URL pubblico", async () => {
    delete process.env.S3_ENDPOINT;
    await expect(
      uploadBufferToStorage({
        buffer: Buffer.from("data"),
        contentType: "image/jpeg",
        folder: "prodotti",
      })
    ).rejects.toThrow("Variabili S3/R2 non configurate");

    process.env = { ...originalEnv, ...VALID_ENV };
    delete process.env.S3_PUBLIC_URL;
    await expect(
      uploadBufferToStorage({
        buffer: Buffer.from("data"),
        contentType: "image/jpeg",
        folder: "prodotti",
      })
    ).rejects.toThrow("Variabili S3_BUCKET_NAME o S3_PUBLIC_URL mancanti.");
  });
});