// src/hooks/useGuestCheckout
// src/hooks/useGuestCheckout.ts
import { useState, useCallback } from 'react';

export function useGuestCheckout(
  user: any,
  cart: any[],
  totalPrice: number,
  pickupTime: string,
  clearCart: () => void,
  setIsCartOpen: (open: boolean) => void
) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSendOrderForGuest = useCallback(
    async (customerName: string, selectedPickupTime?: string) => {
      if (isSubmitting) return null;

      if (!user) {
        alert("Devi effettuare l'accesso o registrarti per inviare l'ordine!");
        return null;
      }

      if (!Array.isArray(cart) || cart.length === 0) {
        alert('Il carrello è vuoto!');
        return null;
      }

      const trimmedName = typeof customerName === 'string' ? customerName.trim() : '';
      if (!trimmedName) {
        alert('Inserisci il nome per l’ordine.');
        return null;
      }

      const safeTotal = Number.isFinite(Number(totalPrice))
        ? Math.max(0, Number(totalPrice))
        : 0;
      const resolvedPickupTime =
        (typeof selectedPickupTime === 'string' && selectedPickupTime.trim()) ||
        pickupTime ||
        'ASAP';

      setIsSubmitting(true);
      try {
        const response = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            customerName: trimmedName,
            pickupTime: resolvedPickupTime,
            items: cart,
            total: safeTotal,
            totalPrice: safeTotal,
            status: 'In attesa',
          }),
        });

        const data = await response.json().catch(() => null);

        if (response.ok) {
          alert('Ordine inviato con successo al pizzaiolo! 🍕');
          clearCart();
          setIsCartOpen(false);
          return data?.orderId ?? data?.order?.id ?? Date.now();
        }

        alert(data?.error || "Errore durante l'invio dell'ordine.");
        return null;
      } catch (err) {
        console.error(err);
        alert('Errore di connessione.');
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    [isSubmitting, user, cart, totalPrice, pickupTime, clearCart, setIsCartOpen]
  );

  return { handleSendOrderForGuest, isSubmitting };
}