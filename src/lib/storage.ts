//lib/storage
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import crypto from 'crypto';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function getS3Client() {
  const endpoint = process.env.S3_ENDPOINT;
  const region = process.env.S3_REGION || 'auto';
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error('Variabili S3/R2 non configurate (S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY).');
  }

  return new S3Client({
    region,
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
}

function getExtensionFromMimeOrName(fileName: string, mimeType: string): string {
  const mimeToExt: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
  };

  if (mimeToExt[mimeType]) {
    return mimeToExt[mimeType];
  }

  const cleanExt = fileName.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  return cleanExt || 'bin';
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

  const bucket = process.env.S3_BUCKET_NAME;
  const publicBaseUrl = process.env.S3_PUBLIC_URL?.replace(/\/$/, '');

  if (!bucket || !publicBaseUrl) {
    throw new Error('Variabili S3_BUCKET_NAME o S3_PUBLIC_URL mancanti.');
  }

  const ext = getExtensionFromMimeOrName(originalName, contentType);
  const key = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  await getS3Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return `${publicBaseUrl}/${key}`;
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