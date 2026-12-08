// src/lib/auth.ts
import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { UserRole } from "../types";

export const SESSION_COOKIE_NAME = "pizzeria_session";

const DEV_FALLBACK_SECRET = "pizzeria-dev-secret-key-cambia-in-produzione";

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) {
    if (process.env.NODE_ENV === "production" && secret.length < 32) {
      throw new Error(
        "AUTH_SECRET troppo debole in produzione (usa almeno 32 caratteri casuali)."
      );
    }
    return secret;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET mancante in ambiente di produzione.");
  }

  return DEV_FALLBACK_SECRET;
}

export const STAFF_ROLES: UserRole[] = [
  "pizzaiolo",
  "corriere",
  "cameriere",
  "gestore",
];

export const ALL_ROLES: UserRole[] = [
  "cliente",
  "cameriere",
  "corriere",
  "gestore",
  "pizzaiolo",
  "admin",
];

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;

  const hashBuffer = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, "hex");

  if (hashBuffer.length !== keyBuffer.length) return false;
  return crypto.timingSafeEqual(hashBuffer, keyBuffer);
}

export function signSessionUserId(userId: string | number): string {
  const secret = getAuthSecret();
  const normalizedId = String(userId).trim();
  const payload = Buffer.from(normalizedId, "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  const secret = getAuthSecret();
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expectedSignature, "utf8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  const userId = Buffer.from(payload, "base64url").toString("utf8").trim();
  return userId.length > 0 ? userId : null;
}

export async function getSessionUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function getSessionUser() {
  const userId = await getSessionUserId();
  if (!userId) return null;

  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      points: true,
      createdAt: true,
    },
  });
}

/**
 * Attivo solo in sviluppo locale se esplicitamente abilitato con ALLOW_DEV_AUTH_BYPASS="true".
 * Mai attivo in produzione.
 */
export function isDevAuthBypassEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.ALLOW_DEV_AUTH_BYPASS === "true"
  );
}

export async function requireRole(allowedRoles: UserRole[]) {
  const user = await getSessionUser();
  if (!user || !allowedRoles.includes(user.role as UserRole)) {
    return null;
  }
  return user;
}

/**
 * Helper per route API: restituisce l'utente autorizzato oppure una NextResponse di errore (401/403).
 */
export async function requireApiRole(allowedRoles: UserRole[]) {
  const user = await getSessionUser();

  if (!user) {
    if (isDevAuthBypassEnabled()) {
      return { user: null, errorResponse: null, isDevBypass: true };
    }
    return {
      user: null,
      errorResponse: NextResponse.json(
        { success: false, error: "Autenticazione richiesta." },
        { status: 401 }
      ),
      isDevBypass: false,
    };
  }

  if (!allowedRoles.includes(user.role as UserRole)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { success: false, error: "Permessi insufficienti." },
        { status: 403 }
      ),
      isDevBypass: false,
    };
  }

  return { user, errorResponse: null, isDevBypass: false };
}