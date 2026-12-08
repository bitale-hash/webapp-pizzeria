//components/pizzaiolo/PizzaioloHeader.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PizzaioloHeader from '../../../src/components/pizzaiolo/PizzaioloHeader';

describe('Component PizzaioloHeader', () => {
  it('mostra i contatori e invoca onDelayAll e setShowHistory quando ci sono ordini attivi', () => {
    const onDelayAll = vi.fn();
    const setShowHistory = vi.fn();

    render(
      <PizzaioloHeader
        activeCount={4}
        completedCount={12}
        showHistory={false}
        setShowHistory={setShowHistory}
        onDelayAll={onDelayAll}
      />
    );

    expect(screen.getByText('Attivi: 4')).toBeInTheDocument();
    expect(screen.getByText('Completati: 12')).toBeInTheDocument();

    const delayBtn = screen.getByRole('button', { name: /15 min \(Tutti\)/i });
    expect(delayBtn).toBeEnabled();
    fireEvent.click(delayBtn);
    expect(onDelayAll).toHaveBeenCalledTimes(1);

    const historyBtn = screen.getByRole('button', { name: /Storico Completati/i });
    expect(historyBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(historyBtn);
    expect(setShowHistory).toHaveBeenCalledWith(true);
  });

  it('disabilita il pulsante +15 min quando activeCount è 0 e aggiorna la label in modalità storico', () => {
    const onDelayAll = vi.fn();
    const setShowHistory = vi.fn();

    render(
      <PizzaioloHeader
        activeCount={0}
        completedCount={5}
        showHistory={true}
        setShowHistory={setShowHistory}
        onDelayAll={onDelayAll}
      />
    );

    const delayBtn = screen.getByRole('button', { name: /15 min \(Tutti\)/i });
    expect(delayBtn).toBeDisabled();
    fireEvent.click(delayBtn);
    expect(onDelayAll).not.toHaveBeenCalled();

    const activeViewBtn = screen.getByRole('button', { name: /Visualizza Attivi/i });
    expect(activeViewBtn).toHaveAttribute('aria-pressed', 'true');
  });
});