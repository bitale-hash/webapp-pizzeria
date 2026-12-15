//tests/context/LanguageContext.test.tsx

import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import {
  LanguageProvider,
  useLanguage,
  translateMenuTextToEn,
} from '../../src/context/LanguageContext';

function ConsumerProbe() {
  const { lang, setLang, toggleLang, t, translateDynamic } = useLanguage();

  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="welcome">{t('welcomeTitle', { name: 'Giulia' })}</span>
      <span data-testid="dynamic">
        {translateDynamic('Pizze speciali con bufala e lunedì')}
      </span>
      <button type="button" onClick={() => setLang('en')}>
        Set EN
      </button>
      <button type="button" onClick={toggleLang}>
        Toggle
      </button>
    </div>
  );
}

describe('LanguageContext & translateMenuTextToEn', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('traduce frasi, ingredienti e giorni della settimana con translateMenuTextToEn', () => {
    expect(translateMenuTextToEn('Pizze Speciali')).toBe('Specialty Pizzas');
    expect(
      translateMenuTextToEn('Pizza con mozzarella di bufala e rucola')
    ).toBe('Pizza with Buffalo Mozzarella and Rocket');
    expect(translateMenuTextToEn('lunedì e venerdì')).toBe('Monday and Friday');
    expect(translateMenuTextToEn('   ')).toBe('   ');
  });

  it('fornisce un fallback sicuro se useLanguage è chiamato fuori da LanguageProvider', () => {
    render(<ConsumerProbe />);

    expect(screen.getByTestId('lang')).toHaveTextContent('it');
    expect(screen.getByTestId('welcome')).toHaveTextContent(
      'Benvenuto, Giulia!'
    );
    expect(screen.getByTestId('dynamic')).toHaveTextContent(
      'Pizze speciali con bufala e lunedì'
    );
  });

  it('aggiorna lingua, interpola parametri, traduce testi dinamici e notifica pizzeria-lang-change', async () => {
    const listener = vi.fn();
    window.addEventListener('pizzeria-lang-change', listener);

    render(
      <LanguageProvider>
        <ConsumerProbe />
      </LanguageProvider>
    );

    expect(screen.getByTestId('lang')).toHaveTextContent('it');
    expect(screen.getByTestId('welcome')).toHaveTextContent(
      'Benvenuto, Giulia!'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Set EN' }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    expect(screen.getByTestId('welcome')).toHaveTextContent('Welcome, Giulia!');
    expect(screen.getByTestId('dynamic')).toHaveTextContent(
      'Specialty Pizzas with Buffalo mozzarella and Monday'
    );
    expect(window.localStorage.getItem('pizzeria_client_lang')).toBe('en');
    expect(listener).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(
        new CustomEvent('pizzeria-lang-change', { detail: 'it' })
      );
    });

    expect(screen.getByTestId('lang')).toHaveTextContent('it');
    expect(screen.getByTestId('welcome')).toHaveTextContent(
      'Benvenuto, Giulia!'
    );

    window.removeEventListener('pizzeria-lang-change', listener);
  });
});