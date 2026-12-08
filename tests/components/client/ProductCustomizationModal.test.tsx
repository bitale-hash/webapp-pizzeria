//tests/components/client/ProductCustomizationModal.test.tsx

import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ProductCustomizationModal, {
  type Extra,
} from '../../../src/components/client/ProductCustomizationModal';
import type { MenuItem } from '../../../src/context/PizzeriaContext';

vi.mock('../../../src/components/client/CustomizationExtrasList', () => ({
  default: ({
    availableExtras,
    onToggleExtra,
  }: {
    availableExtras: Extra[];
    onToggleExtra: (extra: Extra) => void;
  }) => (
    <div>
      {availableExtras.map((extra) => (
        <button
          key={extra.id}
          type="button"
          onClick={() => onToggleExtra(extra)}
        >
          Toggle Extra {extra.name} (+€ {Number(extra.price).toFixed(2)})
        </button>
      ))}
    </div>
  ),
}));

const sampleProduct = {
  id: 1,
  name: 'Margherita DOP',
  price: 8,
} as unknown as MenuItem;

const sampleExtras: Extra[] = [
  { id: 10, name: 'Bufala', price: 2 },
  { id: 11, name: 'Crudo', price: 2.5 },
];

function InteractiveHarness({
  initialQty = 1,
  onConfirm = vi.fn(),
  onClose = vi.fn(),
}: {
  initialQty?: number;
  onConfirm?: () => void;
  onClose?: () => void;
}) {
  const [notes, setNotes] = useState('');
  const [selectedExtras, setSelectedExtras] = useState<Extra[]>([]);
  const [quantity, setQuantity] = useState<number>(initialQty);

  const handleToggleExtra = (extra: Extra) => {
    setSelectedExtras((prev) =>
      prev.some((item) => item.id === extra.id)
        ? prev.filter((item) => item.id !== extra.id)
        : [...prev, extra]
    );
  };

  return (
    <ProductCustomizationModal
      selectedProduct={sampleProduct}
      notes={notes}
      setNotes={setNotes}
      availableExtras={sampleExtras}
      selectedExtras={selectedExtras}
      handleToggleExtra={handleToggleExtra}
      quantity={quantity}
      setQuantity={setQuantity}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

describe('Component ProductCustomizationModal', () => {
  it('calcola correttamente il totale con extra e quantità, aggiorna le note e invoca onConfirm', () => {
    const onConfirm = vi.fn();

    render(<InteractiveHarness initialQty={2} onConfirm={onConfirm} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('🍕 Margherita DOP')).toBeInTheDocument();

    // Base 8.00 * qty 2 = 16.00
    expect(screen.getByText('€ 16.00')).toBeInTheDocument();

    // Aggiunge Bufala (+2.00) -> (8.00 + 2.00) * 2 = 20.00
    fireEvent.click(
      screen.getByRole('button', { name: /Toggle Extra Bufala/i })
    );
    expect(screen.getByText('€ 20.00')).toBeInTheDocument();

    const textarea = screen.getByLabelText(/Note speciali per la cucina:/i);
    fireEvent.change(textarea, { target: { value: 'Ben cotta' } });
    expect(textarea).toHaveValue('Ben cotta');

    fireEvent.click(screen.getByRole('button', { name: /Aggiungi 🛒/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('chiude la modale alla pressione del tasto Escape o cliccando Annulla', () => {
    const onClose = vi.fn();

    render(<InteractiveHarness onClose={onClose} />);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});