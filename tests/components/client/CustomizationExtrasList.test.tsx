//tests/components/client/CustomizationExtrasList.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CustomizationExtrasList, {
  type Extra,
} from '../../../src/components/client/CustomizationExtrasList';

const sampleExtras: Extra[] = [
  { id: 1, name: 'Mozzarella di Bufala', price: 2.5 },
  { id: 2, name: 'Prosciutto Crudo', price: 2 },
  { id: 3, name: 'Rucola', price: 1 },
];

describe('Component CustomizationExtrasList', () => {
  it('non renderizza nulla se availableExtras è vuoto', () => {
    const { container } = render(
      <CustomizationExtrasList
        availableExtras={[]}
        selectedExtras={[]}
        onToggleExtra={vi.fn()}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('mostra gli extra disponibili, evidenzia quelli selezionati e invoca onToggleExtra al click', () => {
    const onToggleExtra = vi.fn();

    render(
      <CustomizationExtrasList
        availableExtras={sampleExtras}
        selectedExtras={[sampleExtras[1]]}
        onToggleExtra={onToggleExtra}
      />
    );

    expect(
      screen.getByRole('group', { name: /Aggiungi Extra \/ Modifiche:/i })
    ).toBeInTheDocument();

    const bufalaBtn = screen.getByRole('button', {
      name: /Mozzarella di Bufala.*\+ € 2\.50/i,
    });
    const crudoBtn = screen.getByRole('button', {
      name: /Prosciutto Crudo.*\+ € 2\.00/i,
    });

    expect(bufalaBtn).toHaveAttribute('aria-pressed', 'false');
    expect(crudoBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(bufalaBtn);
    expect(onToggleExtra).toHaveBeenCalledTimes(1);
    expect(onToggleExtra).toHaveBeenCalledWith(sampleExtras[0]);
  });
});