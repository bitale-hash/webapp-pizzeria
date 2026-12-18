// src/app/api/general/route.ts
// src/app/api/general/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';
import { uploadBufferToStorage, uploadFileToStorage } from '../../../lib/storage';

export const dynamic = 'force-dynamic';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const generalFieldsSchema = z.object({
  restaurantName: z.string().trim().max(150).optional().default(''),
  address: z.string().trim().max(250).optional().default(''),
  phone: z.string().trim().max(60).optional().default(''),
  email: z
    .string()
    .trim()
    .max(150)
    .refine((val) => val === '' || z.string().email().safeParse(val).success, {
      message: 'Email non valida',
    })
    .optional()
    .default(''),
  title: z.string().trim().max(200).optional().default(''),
  subtitle: z.string().trim().max(250).optional().default(''),
  description: z.string().trim().max(2000).optional().default(''),
  facebook: z.string().trim().max(300).optional().default(''),
  instagram: z.string().trim().max(300).optional().default(''),
  whatsapp: z.string().trim().max(60).optional().default(''),
  bookingTitle: z.string().trim().max(200).optional().default(''),
  bookingDescription: z.string().trim().max(2000).optional().default(''),
  webAppUrl: z.string().trim().max(500).optional().default(''),
});

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === '0.0.0.0' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  if (h === 'localhost' || h === '127.0.0.1') {
    return process.env.NODE_ENV === 'production';
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [a, b] = ipv4Match.slice(1).map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
  }
  return false;
}

function normalizeWebAppUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `${/^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(trimmed) ? 'http' : 'https'}://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (isPrivateOrBlockedHostname(parsed.hostname)) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

function validateImageFile(entry: unknown, label: string): string | null {
  if (!(entry instanceof File) || entry.size === 0) {
    return null;
  }
  if (entry.size > MAX_IMAGE_BYTES) {
    return `${label}: il file supera il limite massimo di 5 MB`;
  }
  if (!ALLOWED_IMAGE_TYPES.has(entry.type)) {
    return `${label}: formato immagine non supportato`;
  }
  return null;
}

function revalidateGeneralPaths() {
  revalidatePath('/');
  revalidatePath('/chi-siamo');
  revalidatePath('/prenota');
  revalidatePath('/admin/general');
}

export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const restaurantInfo = await prisma.restaurantInfo.findFirst();
    return NextResponse.json(restaurantInfo || {}, { headers: noStoreHeaders });
  } catch (error: unknown) {
    console.error('Errore GET /api/general:', error);
    return NextResponse.json(
      { error: 'Errore nel caricamento dei dati' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function POST(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        {
          success: false,
          error: 'Formato richiesta non valido (atteso FormData)',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const getOptionalString = (key: string): string | undefined => {
      const val = formData.get(key);
      if (val === null || val === undefined || typeof val !== 'string') {
        return undefined;
      }
      return val;
    };

    const hasWebAppUrlField = formData.has('webAppUrl');

    const rawFields = {
      restaurantName: getOptionalString('restaurantName'),
      address: getOptionalString('address'),
      phone: getOptionalString('phone'),
      email: getOptionalString('email'),
      title: getOptionalString('title'),
      subtitle: getOptionalString('subtitle'),
      description: getOptionalString('description'),
      facebook: getOptionalString('facebook'),
      instagram: getOptionalString('instagram'),
      whatsapp: getOptionalString('whatsapp'),
      bookingTitle: getOptionalString('bookingTitle'),
      bookingDescription: getOptionalString('bookingDescription'),
      webAppUrl: getOptionalString('webAppUrl'),
    };

    const parsedFields = generalFieldsSchema.safeParse(rawFields);
    if (!parsedFields.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedFields.error.issues[0]?.message || 'Dati non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const {
      restaurantName,
      address,
      phone,
      email,
      title,
      subtitle,
      description,
      facebook,
      instagram,
      whatsapp,
      bookingTitle,
      bookingDescription,
      webAppUrl: rawWebAppUrl,
    } = parsedFields.data;

    const normalizedWebAppUrl = normalizeWebAppUrl(rawWebAppUrl);
    if (rawWebAppUrl && !normalizedWebAppUrl) {
      return NextResponse.json(
        { success: false, error: 'URL Web App non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const shouldGenerateQr = formData.get('generateQr') === 'true';

    const presentationImageEntry = formData.get('presentationImage');
    const bookingBgImageEntry = formData.get('bookingBgImage');
    const footerLogoEntry = formData.get('footerLogo');

    const fileError =
      validateImageFile(presentationImageEntry, 'Immagine presentazione') ||
      validateImageFile(bookingBgImageEntry, 'Immagine sfondo prenotazioni') ||
      validateImageFile(footerLogoEntry, 'Logo footer');

    if (fileError) {
      return NextResponse.json(
        { success: false, error: fileError },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const removePresentationImage =
      formData.get('removePresentationImage') === 'true';
    const removeBookingBgImage = formData.get('removeBookingBgImage') === 'true';
    const removeFooterLogo = formData.get('removeFooterLogo') === 'true';

    const existingInfo = await prisma.restaurantInfo.findFirst();

    let presentationImageUrl = existingInfo?.presentationImage || '';
    let bookingBgImageUrl = existingInfo?.bookingBgImage || '';
    let footerLogoUrl = existingInfo?.footerLogo || '';

    // Preserva sempre webAppUrl e qrCodeUrl esistenti salvo generazione QR esplicita
    let finalWebAppUrl = existingInfo?.webAppUrl || '';
    let qrCodeUrl = existingInfo?.qrCodeUrl || '';

    // 1. Immagine di presentazione
    if (
      presentationImageEntry instanceof File &&
      presentationImageEntry.size > 0
    ) {
      presentationImageUrl = await uploadFileToStorage(
        presentationImageEntry,
        'chi-siamo'
      );
    } else if (removePresentationImage) {
      presentationImageUrl = '';
    }

    // 2. Immagine sfondo prenotazioni
    if (bookingBgImageEntry instanceof File && bookingBgImageEntry.size > 0) {
      bookingBgImageUrl = await uploadFileToStorage(
        bookingBgImageEntry,
        'chi-siamo'
      );
    } else if (removeBookingBgImage) {
      bookingBgImageUrl = '';
    }

    // 3. Logo footer
    if (footerLogoEntry instanceof File && footerLogoEntry.size > 0) {
      footerLogoUrl = await uploadFileToStorage(footerLogoEntry, 'chi-siamo');
    } else if (removeFooterLogo) {
      footerLogoUrl = '';
    }

    // 4. Genera e carica QR Code solo se richiesto esplicitamente con generateQr=true
    if (shouldGenerateQr) {
      finalWebAppUrl = normalizedWebAppUrl;

      if (normalizedWebAppUrl) {
        const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(
          normalizedWebAppUrl
        )}`;
        const qrResponse = await fetch(qrApiUrl, {
          signal: AbortSignal.timeout(8000),
        });
        if (qrResponse.ok) {
          const qrBuffer = Buffer.from(await qrResponse.arrayBuffer());
          if (qrBuffer.byteLength > 0) {
            const contentType =
              qrResponse.headers.get('content-type') || 'image/png';
            qrCodeUrl = await uploadBufferToStorage({
              buffer: qrBuffer,
              contentType,
              originalName: 'qr-code.png',
              folder: 'qr',
            });
          }
        }
      } else {
        qrCodeUrl = '';
      }
    } else if (hasWebAppUrlField && normalizedWebAppUrl) {
      finalWebAppUrl = normalizedWebAppUrl;
    }

    const infoPayload = {
      restaurantName,
      address,
      phone,
      email,
      title,
      subtitle,
      description,
      presentationImage: presentationImageUrl,
      bookingTitle,
      bookingDescription,
      bookingBgImage: bookingBgImageUrl,
      footerLogo: footerLogoUrl,
      facebook,
      instagram,
      whatsapp,
      webAppUrl: finalWebAppUrl,
      qrCodeUrl,
    };

    const savedInfo = existingInfo
      ? await prisma.restaurantInfo.update({
          where: { id: existingInfo.id },
          data: infoPayload,
        })
      : await prisma.restaurantInfo.create({
          data: infoPayload,
        });

    revalidateGeneralPaths();

    return NextResponse.json(
      { success: true, data: savedInfo },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore dettagliato POST /api/general:', error);
    return NextResponse.json(
      { success: false, error: 'Errore nel salvataggio dei dati' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
