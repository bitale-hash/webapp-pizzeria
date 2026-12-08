//tests/components/admin/settings/OrderTypesManager.test.tsx

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import OrderTypesManager, {
  type OrderTypesConfig,
} from "../../../../src/components/admin/settings/OrderTypesManager";

const BASE_ORDER_TYPES: OrderTypesConfig = {
  enableCounterPickup: true,
  enableTableService: true,
  enableDelivery: true,
  tableServiceFee: 1.5,
  deliveryFee: 2.5,
  minDeliveryOrder: 15,
  totalTables: 24,
  maxDeliveryDistance: 6,
};

describe("OrderTypesManager", () => {
  const onChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("impedisce di disattivare l'ultimo tipo di ordine attivo e mostra un alert", () => {
    const checkboxes = () => screen.getAllByRole("checkbox");

    render(
      <OrderTypesManager
        orderTypes={{
          ...BASE_ORDER_TYPES,
          enableCounterPickup: true,
          enableTableService: false,
          enableDelivery: false,
        }}
        onChange={onChange}
      />
    );

    fireEvent.click(checkboxes()[0]);

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Deve restare attivo almeno un tipo di ritiro o consegna."
    );
  });

  it("aggiorna i parametri del servizio al tavolo e della consegna a domicilio", () => {
    render(
      <OrderTypesManager orderTypes={BASE_ORDER_TYPES} onChange={onChange} />
    );

    fireEvent.change(screen.getByLabelText(/Costo coperto a persona/i), {
      target: { value: "2" },
    });
    expect(onChange).toHaveBeenCalledWith("tableServiceFee", 2);

    fireEvent.change(
      screen.getByLabelText(/Numero Totale di Tavoli nel Locale/i),
      { target: { value: "30" } }
    );
    expect(onChange).toHaveBeenCalledWith("totalTables", 30);

    fireEvent.change(screen.getByLabelText(/Costo del trasporto \/ consegna/i), {
      target: { value: "3.5" },
    });
    expect(onChange).toHaveBeenCalledWith("deliveryFee", 3.5);

    fireEvent.change(screen.getByLabelText(/Spesa minima per la consegna/i), {
      target: { value: "20" },
    });
    expect(onChange).toHaveBeenCalledWith("minDeliveryOrder", 20);

    fireEvent.change(screen.getByLabelText(/Distanza massima consegna/i), {
      target: { value: "8" },
    });
    expect(onChange).toHaveBeenCalledWith("maxDeliveryDistance", 8);
  });
});