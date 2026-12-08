 
// src/util/coverUtils.ts

export interface CoverCheckableEntry {
  name?: unknown;
  notes?: unknown;
  product?: { name?: unknown } | null;
}

const COVER_EXACT_LABELS = new Set(['coperto', 'coperti']);
const COVER_PREFIXES = ['coperto ', 'coperti '];
const PLACEHOLDER_NAMES = new Set(['', 'prodotto']);

function normalizeLowerText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value).trim().toLowerCase()
    : '';
}

function matchesCoverPhrase(value: string): boolean {
  if (!value) return false;
  if (COVER_EXACT_LABELS.has(value)) return true;
  return COVER_PREFIXES.some((prefix) => value.startsWith(prefix));
}

export function isCoverEntry(entry: CoverCheckableEntry | null | undefined): boolean {
  if (!entry || typeof entry !== 'object') return false;

  const productObj =
    entry.product && typeof entry.product === 'object'
      ? (entry.product as { name?: unknown })
      : null;

  const rawName = normalizeLowerText(productObj?.name ?? entry.name);
  if (matchesCoverPhrase(rawName)) {
    return true;
  }

  const rawNotes = normalizeLowerText(entry.notes);
  if (PLACEHOLDER_NAMES.has(rawName) && matchesCoverPhrase(rawNotes)) {
    return true;
  }

  return false;
}