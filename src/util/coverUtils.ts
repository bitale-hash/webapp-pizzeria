// utils/coverUtils.ts

export interface CoverCheckableEntry {
  name?: unknown;
  notes?: unknown;
  product?: { name?: unknown } | null;
}

export function isCoverEntry(entry: CoverCheckableEntry | null | undefined): boolean {
  if (!entry || typeof entry !== 'object') return false;

  const productObj =
    entry.product && typeof entry.product === 'object'
      ? (entry.product as { name?: unknown })
      : null;

  const rawName = String(productObj?.name ?? entry.name ?? '').trim().toLowerCase();
  const rawNotes = String(entry.notes ?? '').trim().toLowerCase();

  if (
    rawName === 'coperto' ||
    rawName === 'coperti' ||
    rawName.startsWith('coperto ') ||
    rawName.startsWith('coperti ')
  ) {
    return true;
  }

  if (
    (rawName === '' || rawName === 'prodotto') &&
    (rawNotes === 'coperto' || rawNotes.startsWith('coperto'))
  ) {
    return true;
  }

  return false;
}