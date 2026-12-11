//tests/components/CookieBanner.test.tsx
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CookieBanner, {
  OPEN_COOKIE_SETTINGS_EVENT,
} from '../../src/components/CookieBanner';
import {
  COOKIE_CONSENT_STORAGE_KEY,
  readCookieConsent,
} from '../../src/lib/cookieConsent';

let mockPathname = '/';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

describe('CookieBanner', () => {
  beforeEach(() => {
    mockPathname = '/';
    window.localStorage.clear();
    document.body.style.overflow = '';
    vi.restoreAllMocks();
  });

  it('mostra il modal su / quando non c è consenso salvato e blocca lo scroll', () => {
    mockPathname = '/';
    render(<CookieBanner />);

    expect(
      screen.getByRole('dialog', { name: /preferenze cookie e privacy/i })
    ).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    expect(
      screen.getByRole('link', { name: /privacy policy/i })
    ).toHaveAttribute('href', '/privacy');
    expect(
      screen.getByRole('link', { name: /cookie policy/i })
    ).toHaveAttribute('href', '/cookie');
  });

  it('mostra il modal su /client quando non c è consenso salvato', () => {
    mockPathname = '/client';
    render(<CookieBanner />);

    expect(
      screen.getByRole('dialog', { name: /preferenze cookie e privacy/i })
    ).toBeInTheDocument();
  });

  it('non apre automaticamente il modal su altre pagine come /admin o /privacy', () => {
    mockPathname = '/admin';
    const { rerender } = render(<CookieBanner />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    mockPathname = '/privacy';
    rerender(<CookieBanner />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('non mostra il modal se esiste già un consenso salvato', () => {
    window.localStorage.setItem(
      COOKIE_CONSENT_STORAGE_KEY,
      JSON.stringify({
        necessary: true,
        preferences: false,
        analytics: false,
        marketing: false,
        updatedAt: '2026-12-11T10:00:00.000Z',
        version: 1,
      })
    );

    render(<CookieBanner />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('salva solo i cookie essenziali e chiude il modal cliccando "Accetta solo i cookies essenziali"', () => {
    render(<CookieBanner />);

    fireEvent.click(
      screen.getByRole('button', { name: /accetta solo i cookies essenziali/i })
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');

    expect(readCookieConsent()).toMatchObject({
      necessary: true,
      preferences: false,
      analytics: false,
      marketing: false,
    });
  });

  it('abilita tutte le categorie e chiude il modal cliccando "Accetta tutti i cookies"', () => {
    render(<CookieBanner />);

    fireEvent.click(
      screen.getByRole('button', { name: /accetta tutti i cookies/i })
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    expect(readCookieConsent()).toMatchObject({
      necessary: true,
      preferences: true,
      analytics: true,
      marketing: true,
    });
  });

  it('permette di personalizzare e salvare le singole preferenze', () => {
    render(<CookieBanner />);

    fireEvent.click(
      screen.getByRole('button', { name: /personalizza singole categorie/i })
    );

    const checkboxes = screen.getAllByRole('checkbox');
    // 0: Essenziali (disabled), 1: Preferenze, 2: Statistiche, 3: Marketing
    expect(checkboxes[0]).toBeChecked();
    expect(checkboxes[0]).toBeDisabled();

    fireEvent.click(checkboxes[1]); // Preferenze -> true
    fireEvent.click(checkboxes[3]); // Marketing -> true

    fireEvent.click(screen.getByRole('button', { name: /salva preferenze/i }));

    expect(readCookieConsent()).toMatchObject({
      necessary: true,
      preferences: true,
      analytics: false,
      marketing: true,
    });
  });

  it('riapre il modal in modalità personalizzazione anche su altre route quando viene emesso OPEN_COOKIE_SETTINGS_EVENT', () => {
    mockPathname = '/cookie';
    window.localStorage.setItem(
      COOKIE_CONSENT_STORAGE_KEY,
      JSON.stringify({
        necessary: true,
        preferences: false,
        analytics: false,
        marketing: false,
        updatedAt: '2026-12-11T10:00:00.000Z',
        version: 1,
      })
    );

    render(<CookieBanner />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent(window, new Event(OPEN_COOKIE_SETTINGS_EVENT));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /salva preferenze/i })
    ).toBeInTheDocument();
  });
});