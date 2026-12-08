//tests/components/client/PickupScheduleSection.test.tsx

import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PickupScheduleSection from '../../../src/components/client/sub-components/PickupScheduleSection';

function SelectHarness({
  initialSlot = '19:30',
  slots = ['19:30', '19:45', '20:00'],
  onSlotChange = vi.fn(),
}: {
  initialSlot?: string;
  slots?: string[];
  onSlotChange?: (value: string) => void;
}) {
  const [pickupTime, setPickupTime] = useState(initialSlot);

  const handleChange = (val: string) => {
    setPickupTime(val);
    onSlotChange(val);
  };

  return (
    <PickupScheduleSection
      hasOnlyFixedTime={false}
      fixedMinutes={1}
      pickupTime={pickupTime}
      setPickupTime={handleChange}
      availablePickupSlots={slots}
    />
  );
}

describe('Component PickupScheduleSection', () => {
  it('mostra il banner a tempo fisso con singolare o plurale corretto quando hasOnlyFixedTime è true', () => {
    const { rerender } = render(
      <PickupScheduleSection
        hasOnlyFixedTime={true}
        fixedMinutes={1}
        pickupTime=""
        setPickupTime={vi.fn()}
        availablePickupSlots={[]}
      />
    );

    expect(
      screen.getByText(/L'ordine sarà pronto tra 1 minuto/i)
    ).toBeInTheDocument();

    rerender(
      <PickupScheduleSection
        hasOnlyFixedTime={true}
        fixedMinutes={10}
        pickupTime=""
        setPickupTime={vi.fn()}
        availablePickupSlots={[]}
      />
    );

    expect(
      screen.getByText(/L'ordine sarà pronto tra 10 minuti/i)
    ).toBeInTheDocument();
  });

  it('renderizza gli slot disponibili con fascia +15 min, evidenzia il primo disponibile e aggiorna la selezione', () => {
    const onSlotChange = vi.fn();

    render(
      <SelectHarness
        initialSlot="19:30"
        slots={['19:30', '19:45']}
        onSlotChange={onSlotChange}
      />
    );

    const select = screen.getByLabelText(/Intervallo di Ritiro Previsto:/i);
    expect(select).toHaveValue('19:30');
    expect(
      screen.getByRole('option', {
        name: /tra le 19:30 e le 19:45 ⭐ \(Primo disponibile\)/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', {
        name: /tra le 19:45 e le 20:00/i,
      })
    ).toBeInTheDocument();

    fireEvent.change(select, { target: { value: '19:45' } });
    expect(select).toHaveValue('19:45');
    expect(onSlotChange).toHaveBeenCalledWith('19:45');
  });

  it('mostra l’opzione ASAP quando non ci sono slot disponibili', () => {
    render(
      <PickupScheduleSection
        hasOnlyFixedTime={false}
        fixedMinutes={1}
        pickupTime=""
        setPickupTime={vi.fn()}
        availablePickupSlots={[]}
      />
    );

    const select = screen.getByLabelText(/Intervallo di Ritiro Previsto:/i);
    expect(select).toHaveValue('ASAP');
    expect(
      screen.getByRole('option', {
        name: 'Nessuno slot disponibile o locale chiuso',
      })
    ).toBeInTheDocument();
  });
});