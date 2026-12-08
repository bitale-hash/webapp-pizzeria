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

export function normalizePhone(raw: string): string {
  if (hasUndesiredUnicode(raw)) return "";
  const cleaned = raw.replace(/[\s\-().]/g, "");
  if (!cleaned) return "";
  if (cleaned.startsWith("00")) return "+" + cleaned.slice(2);
  if (cleaned.startsWith("+")) return cleaned;
  // Se inizia con 3 (cellulare italiano senza prefisso), aggiunge +39
  if (/^3\d{8,9}$/.test(cleaned)) return "+39" + cleaned;
  return cleaned;
}

export function validatePhone(raw: string, required = false): ValidationResult {
  if (hasUndesiredUnicode(raw)) {
    return {
      valid: false,
      error: "Inserisci un numero di telefono valido (es. +39 333 1234567).",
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
      error: "Inserisci un numero di telefono valido (es. +39 333 1234567).",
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