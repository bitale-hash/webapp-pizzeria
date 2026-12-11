//src/lib/cookieConsent.ts

'use client';

export interface CookieConsentState {
  necessary: true; // Sempre attivo: serve per funzionamento base, sessione e carrello
  preferences: boolean; // Es. preferenze UI (lingua, impostazioni non essenziali)
  analytics: boolean; // Es. statistiche non essenziali
  marketing: boolean; // Es. promozioni/tracciamento esterno
  updatedAt: string;
  version: number;
}

export const COOKIE_CONSENT_STORAGE_KEY = 'pizzeria_cookie_consent_v1';
export const COOKIE_CONSENT_EVENT = 'pizzeria:cookie-consent-updated';
export const CONSENT_VERSION = 1;

export const DEFAULT_CONSENT: CookieConsentState = {
  necessary: true,
  preferences: false,
  analytics: false,
  marketing: false,
  updatedAt: '',
  version: CONSENT_VERSION,
};

export function readCookieConsent(): CookieConsentState | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (!parsed || typeof parsed !== 'object') return null;

    return {
      necessary: true,
      preferences: Boolean(parsed.preferences),
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      version: typeof parsed.version === 'number' ? parsed.version : CONSENT_VERSION,
    };
  } catch {
    return null;
  }
}

export function saveCookieConsent(
  choices: Omit<CookieConsentState, 'necessary' | 'updatedAt' | 'version'>
): CookieConsentState {
  const nextState: CookieConsentState = {
    necessary: true,
    preferences: Boolean(choices.preferences),
    analytics: Boolean(choices.analytics),
    marketing: Boolean(choices.marketing),
    updatedAt: new Date().toISOString(),
    version: CONSENT_VERSION,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        COOKIE_CONSENT_STORAGE_KEY,
        JSON.stringify(nextState)
      );
      window.dispatchEvent(
        new CustomEvent<CookieConsentState>(COOKIE_CONSENT_EVENT, {
          detail: nextState,
        })
      );
    } catch {
      // Ignora eventuali errori di storage in modalità privata restrittiva
    }
  }

  return nextState;
}

export function acceptAllCookies(): CookieConsentState {
  return saveCookieConsent({
    preferences: true,
    analytics: true,
    marketing: true,
  });
}

export function acceptNecessaryCookiesOnly(): CookieConsentState {
  return saveCookieConsent({
    preferences: false,
    analytics: false,
    marketing: false,
  });
}