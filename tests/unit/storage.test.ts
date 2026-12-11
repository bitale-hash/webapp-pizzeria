//tests/unit/storage.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const putMock = vi.fn();

vi.mock("@vercel/blob", () => {
  return {
    put: (...args: unknown[]) => putMock(...args),
  };
});

import {
  uploadBufferToStorage,
  uploadFileToStorage,
  resolveFileExtension,
} from "../../src/lib/storage";

describe("lib/storage - Unit Tests", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv, BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_test_token" };
    putMock.mockImplementation(async (pathname: string) => ({
      url: `https://store-id.public.blob.vercel-storage.com/${pathname}`,
    }));
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("carica un buffer valido su Vercel Blob e restituisce l'URL pubblico", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1700000000000);

    const buf = Buffer.from("fake-image-bytes");
    const url = await uploadBufferToStorage({
      buffer: buf,
      contentType: "image/png",
      originalName: "margherita.png",
      folder: "prodotti",
    });

    expect(url).toMatch(
      /^https:\/\/store-id\.public\.blob\.vercel-storage\.com\/prodotti\/1700000000000-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/i
    );
    expect(putMock).toHaveBeenCalledTimes(1);
    const [pathname, body, options] = putMock.mock.calls[0];
    expect(String(pathname)).toMatch(
      /^prodotti\/1700000000000-[0-9a-f-]{36}\.png$/i
    );
    expect(body).toEqual(buf);
    expect(options).toMatchObject({
      access: "public",
      contentType: "image/png",
      addRandomSuffix: false,
      token: "vercel_blob_rw_test_token",
    });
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
      /^https:\/\/store-id\.public\.blob\.vercel-storage\.com\/chi-siamo\/1700000000123-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/i
    );
    expect(putMock).toHaveBeenCalledTimes(1);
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

    const uploadedBody = putMock.mock.calls[0][1] as Buffer;
    const uploadedText = uploadedBody.toString("utf8");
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

    expect(putMock).not.toHaveBeenCalled();
  });

  it("lancia errore se manca BLOB_READ_WRITE_TOKEN", async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    await expect(
      uploadBufferToStorage({
        buffer: Buffer.from("data"),
        contentType: "image/jpeg",
        folder: "prodotti",
      })
    ).rejects.toThrow("Variabile BLOB_READ_WRITE_TOKEN non configurata.");
  });
});