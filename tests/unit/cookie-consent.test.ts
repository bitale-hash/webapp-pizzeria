//tests/unit/cookie-consent.test.ts

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  COOKIE_CONSENT_STORAGE_KEY,
  COOKIE_CONSENT_EVENT,
  CONSENT_VERSION,
  readCookieConsent,
  saveCookieConsent,
  acceptAllCookies,
  acceptNecessaryCookiesOnly,
  type CookieConsentState,
} from '../../src/lib/cookieConsent';

describe('cookieConsent', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('restituisce null se non è presente alcun consenso salvato', () => {
    expect(readCookieConsent()).toBeNull();
  });

  it('salva solo i cookie necessari quando si sceglie "Solo necessari"', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    const result = acceptNecessaryCookiesOnly();

    expect(result.necessary).toBe(true);
    expect(result.preferences).toBe(false);
    expect(result.analytics).toBe(false);
    expect(result.marketing).toBe(false);
    expect(result.version).toBe(CONSENT_VERSION);
    expect(result.updatedAt).toBeTruthy();

    const stored = readCookieConsent();
    expect(stored).toEqual(result);

    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    const dispatchedEvent = dispatchSpy.mock.calls[0][0] as CustomEvent<CookieConsentState>;
    expect(dispatchedEvent.type).toBe(COOKIE_CONSENT_EVENT);
    expect(dispatchedEvent.detail).toEqual(result);
  });

  it('abilita tutte le categorie quando si sceglie "Accetta tutti"', () => {
    const result = acceptAllCookies();

    expect(result.necessary).toBe(true);
    expect(result.preferences).toBe(true);
    expect(result.analytics).toBe(true);
    expect(result.marketing).toBe(true);
    expect(readCookieConsent()).toEqual(result);
  });

  it('salva una personalizzazione parziale mantenendo necessary sempre true', () => {
    const saved = saveCookieConsent({
      preferences: true,
      analytics: false,
      marketing: true,
    });

    expect(saved.necessary).toBe(true);
    expect(saved.preferences).toBe(true);
    expect(saved.analytics).toBe(false);
    expect(saved.marketing).toBe(true);

    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(readCookieConsent()).toEqual(saved);
  });

  it('gestisce JSON corrotto nello storage senza lanciare eccezioni', () => {
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, '{json-non-valido');
    expect(readCookieConsent()).toBeNull();
  });
});