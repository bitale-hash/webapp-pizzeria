 // src/lib/storage.ts
 
import { put } from '@vercel/blob';
import crypto from 'crypto';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

export function resolveFileExtension(fileName: string, mimeType: string): string {
  if (MIME_TO_EXT[mimeType]) {
    return MIME_TO_EXT[mimeType];
  }

  const lastDotIndex = fileName.lastIndexOf('.');
  if (lastDotIndex <= 0 || lastDotIndex === fileName.length - 1) {
    return 'bin';
  }

  const rawExt = fileName.slice(lastDotIndex + 1).toLowerCase();
  const cleanExt = rawExt.replace(/[^a-z0-9]/g, '');
  return cleanExt || 'bin';
}

function sanitizeSvgBuffer(buffer: Buffer): Buffer {
  const svgText = buffer.toString('utf8');
  const cleaned = svgText
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  return Buffer.from(cleaned, 'utf8');
}

export async function uploadBufferToStorage(params: {
  buffer: Buffer;
  contentType: string;
  originalName?: string;
  folder: 'chi-siamo' | 'prodotti' | 'qr';
}): Promise<string> {
  const { buffer, contentType, originalName = 'file', folder } = params;

  if (!ALLOWED_MIME_TYPES.has(contentType)) {
    throw new Error(`Formato immagine non supportato: ${contentType}`);
  }

  if (buffer.byteLength === 0) {
    throw new Error('Il file è vuoto.');
  }

  if (buffer.byteLength > MAX_FILE_SIZE_BYTES) {
    throw new Error('Il file supera la dimensione massima consentita (5 MB).');
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error('Variabile BLOB_READ_WRITE_TOKEN non configurata.');
  }

  const payloadBuffer =
    contentType === 'image/svg+xml' ? sanitizeSvgBuffer(buffer) : buffer;

  const ext = resolveFileExtension(originalName, contentType);
  const pathname = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  const blob = await put(pathname, payloadBuffer, {
    access: 'public',
    contentType,
    addRandomSuffix: false,
    cacheControlMaxAge: 31536000,
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  return blob.url;
}

export async function uploadFileToStorage(
  file: File,
  folder: 'chi-siamo' | 'prodotti' | 'qr'
): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  return uploadBufferToStorage({
    buffer,
    contentType: file.type,
    originalName: file.name,
    folder,
  });
}