// src/app/api/cron/cleanup/route.ts
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { cleanupCompletedOrders } from '../../../../lib/cleanupOrders';

function isValidCronSecret(authHeader: string | null, secret: string): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }

  const providedToken = authHeader.slice('Bearer '.length).trim();
  const expectedToken = secret.trim();

  if (!providedToken || !expectedToken) {
    return false;
  }

  const providedBuf = Buffer.from(providedToken, 'utf8');
  const expectedBuf = Buffer.from(expectedToken, 'utf8');

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export async function GET(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      if (process.env.NODE_ENV === 'production') {
        console.error('❌ CRON_SECRET non configurato in produzione');
        return NextResponse.json(
          { success: false, error: 'Configurazione cron mancante' },
          { status: 500 }
        );
      }
    } else {
      const authHeader = request.headers.get('authorization');
      if (!isValidCronSecret(authHeader, cronSecret)) {
        return NextResponse.json(
          { success: false, error: 'Non autorizzato' },
          { status: 401 }
        );
      }
    }

    const result = await cleanupCompletedOrders();
    return NextResponse.json({
      ...result,
      success: typeof (result as { success?: boolean })?.success === 'boolean'
        ? (result as { success: boolean }).success
        : true,
    });

  } catch (error) {
    console.error('❌ Errore GET /api/cron/cleanup:', error);
    return NextResponse.json(
      { success: false, error: 'Errore interno' },
      { status: 500 }
    );
  }
}