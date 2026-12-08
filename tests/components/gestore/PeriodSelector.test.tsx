//tests/components/gestore/PeriodSelector.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PeriodSelector from '../../../src/components/gestore/Panoramica/sub-components/PeriodSelector';

describe('Component PeriodSelector', () => {
  it('evidenzia il periodo selezionato e invoca onSelectPeriod al click', () => {
    const onSelectPeriod = vi.fn();

    render(
      <PeriodSelector
        selectedPeriod="1month"
        onSelectPeriod={onSelectPeriod}
      />
    );

    const oneMonthBtn = screen.getByRole('button', { name: 'Ultimo Mese' });
    const sixMonthsBtn = screen.getByRole('button', { name: 'Ultimi 6 Mesi' });
    const yearBtn = screen.getByRole('button', { name: 'Ultimo Anno' });

    expect(oneMonthBtn).toHaveAttribute('aria-pressed', 'true');
    expect(sixMonthsBtn).toHaveAttribute('aria-pressed', 'false');
    expect(yearBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(sixMonthsBtn);
    expect(onSelectPeriod).toHaveBeenCalledWith('6months');
  });
});