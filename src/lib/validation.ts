// src/lib/validation.ts
 
export interface ValidationResult {
  valid: boolean;
  error?: string;
}

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const NAME_REGEX = /^[a-zA-ZÀ-ÿ' -]{2,60}$/;
const UNDESIRED_UNICODE_REGEX = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/u;

function hasUndesiredUnicode(raw: string): boolean {
  return UNDESIRED_UNICODE_REGEX.test(raw);
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateEmail(raw: string): ValidationResult {
  if (hasUndesiredUnicode(raw)) {
    return { valid: false, error: "Inserisci un'email valida (es. nome@dominio.it)." };
  }
  const email = normalizeEmail(raw);
  if (!email) {
    return { valid: false, error: "L'indirizzo email è obbligatorio." };
  }
  if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { valid: false, error: "Inserisci un'email valida (es. nome@dominio.it)." };
  }
  const domain = email.split("@")[1];
  if (
    !domain ||
    !domain.includes(".") ||
    domain.startsWith(".") ||
    domain.endsWith(".") ||
    domain.includes("..")
  ) {
    return { valid: false, error: "Il dominio dell'email non è valido." };
  }
  return { valid: true };
}

/**
 * Normalizza un numero di telefono (con focus su utenze italiane e internazionali):
 * +393408996666 | 393408996666 | 00393408996666 | 3408996666 -> "+393408996666"
 */
export function normalizePhone(raw: string): string {
  if (hasUndesiredUnicode(raw)) return "";
  const cleaned = raw.replace(/[\s\-().]/g, "");
  if (!cleaned) return "";

  let international = cleaned;
  if (international.startsWith("00")) {
    international = "+" + international.slice(2);
  } else if (!international.startsWith("+")) {
    if (/^39(3\d{8,9}|0\d{5,10})$/.test(international)) {
      international = "+" + international;
    } else if (/^(3\d{8,9}|0\d{5,10})$/.test(international)) {
      international = "+39" + international;
    }
  }

  return international;
}

/**
 * Restituisce le varianti più comuni del numero per cercare record già salvati a DB
 * indipendentemente dal formato (+39..., 39..., 0039..., numero locale).
 */
export function getPhoneLookupCandidates(raw: string): string[] {
  const trimmed = raw.trim();
  const normalized = normalizePhone(trimmed);
  const candidates = new Set<string>();

  if (trimmed) candidates.add(trimmed);
  if (normalized) {
    candidates.add(normalized);
    if (normalized.startsWith("+")) {
      const digitsOnly = normalized.slice(1);
      candidates.add(digitsOnly);
      candidates.add("00" + digitsOnly);
      if (digitsOnly.startsWith("39") && digitsOnly.length > 4) {
        candidates.add(digitsOnly.slice(2));
      }
    }
  }

  return Array.from(candidates);
}

export function validatePhone(raw: string, required = false): ValidationResult {
  if (hasUndesiredUnicode(raw)) {
    return {
      valid: false,
      error: "Inserisci un numero di telefono valido (es. +39 340 8996666).",
    };
  }
  const normalized = normalizePhone(raw);
  if (!normalized) {
    return required
      ? { valid: false, error: "Il numero di telefono è obbligatorio." }
      : { valid: true };
  }
  if (!/^\+?[1-9]\d{7,14}$/.test(normalized)) {
    return {
      valid: false,
      error: "Inserisci un numero di telefono valido (es. +39 340 8996666).",
    };
  }
  return { valid: true };
}

export function validateName(raw: string): ValidationResult {
  if (hasUndesiredUnicode(raw)) {
    return {
      valid: false,
      error: "Il nome deve contenere tra 2 e 60 caratteri alfabetici.",
    };
  }
  const name = raw.trim();
  if (!name) {
    return { valid: false, error: "Il nome e cognome è obbligatorio." };
  }
  if (/\s{2,}/.test(name) || !NAME_REGEX.test(name)) {
    return {
      valid: false,
      error: "Il nome deve contenere tra 2 e 60 caratteri alfabetici.",
    };
  }
  return { valid: true };
}

export function validatePassword(raw: string): ValidationResult {
  if (hasUndesiredUnicode(raw)) {
    return {
      valid: false,
      error: "La password deve includere almeno una lettera e un numero.",
    };
  }
  if (!raw || raw.length < 8) {
    return {
      valid: false,
      error: "La password deve contenere almeno 8 caratteri.",
    };
  }
  if (!/[a-zA-Z]/.test(raw) || !/\d/.test(raw)) {
    return {
      valid: false,
      error: "La password deve includere almeno una lettera e un numero.",
    };
  }
  return { valid: true };
}