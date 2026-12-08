//tests/components/client/OrderTypeSelector.test.tsx

import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import OrderTypeSelector from '../../../src/components/client/sub-components/OrderTypeSelector';

function SelectorHarness({
  initialType = 'counter',
  onSelectType = vi.fn(),
  onInfoChange = vi.fn(),
}: {
  initialType?: string;
  onSelectType?: (type: string) => void;
  onInfoChange?: (field: string, value: string) => void;
}) {
  const [selectedType, setSelectedType] = useState(initialType);
  const [info, setInfo] = useState({
    tableNumber: '',
    deliveryAddress: '',
  });

  const handleType = (type: string) => {
    setSelectedType(type);
    onSelectType(type);
  };

  const handleInfo = (field: string, value: string) => {
    setInfo((prev) => ({ ...prev, [field]: value }));
    onInfoChange(field, value);
  };

  return (
    <OrderTypeSelector
      selectedType={selectedType}
      onSelectType={handleType}
      additionalInfo={info}
      onInfoChange={handleInfo}
    />
  );
}

describe('Component OrderTypeSelector', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('mostra le opzioni abilitate, rivela i campi dinamici per tavolo e consegna e notifica le modifiche', async () => {
    const onSelectType = vi.fn();
    const onInfoChange = vi.fn();

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          success: true,
          settings: {
            order_types_config: JSON.stringify({
              enableCounterPickup: true,
              enableTableService: true,
              enableDelivery: true,
            }),
          },
        }),
    }) as unknown as typeof fetch;

    render(
      <SelectorHarness
        initialType="counter"
        onSelectType={onSelectType}
        onInfoChange={onInfoChange}
      />
    );

    const tableRadio = await screen.findByRole('radio', {
      name: /Servizio al Tavolo/i,
    });
    expect(
      screen.getByRole('radio', { name: /Ritiro alla Cassa \/ Locale/i })
    ).toBeChecked();

    fireEvent.click(tableRadio);
    expect(onSelectType).toHaveBeenCalledWith('table');

    const tableInput = screen.getByLabelText(/Numero Tavolo \*/i);
    fireEvent.change(tableInput, { target: { value: '12' } });
    expect(onInfoChange).toHaveBeenCalledWith('tableNumber', '12');

    const deliveryRadio = screen.getByRole('radio', {
      name: /Asporto \/ Consegna a Indirizzo/i,
    });
    fireEvent.click(deliveryRadio);
    expect(onSelectType).toHaveBeenCalledWith('delivery');

    const addressInput = screen.getByLabelText(/Indirizzo di Consegna \*/i);
    fireEvent.change(addressInput, { target: { value: 'Via Roma 10' } });
    expect(onInfoChange).toHaveBeenCalledWith('deliveryAddress', 'Via Roma 10');
  });

  it('reindirizza su una modalità disponibile se quella selezionata è disabilitata nelle impostazioni', async () => {
    const onSelectType = vi.fn();

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          success: true,
          settings: {
            enable_counter_pickup: 'false',
            enable_table_service: 'true',
            enable_delivery: 'true',
          },
        }),
    }) as unknown as typeof fetch;

    render(
      <SelectorHarness initialType="counter" onSelectType={onSelectType} />
    );

    await waitFor(() => {
      expect(onSelectType).toHaveBeenCalledWith('table');
    });
    expect(
      screen.queryByRole('radio', { name: /Ritiro alla Cassa \/ Locale/i })
    ).not.toBeInTheDocument();
  });
});