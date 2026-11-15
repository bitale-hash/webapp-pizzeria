// src/hooks/useGuestCheckout.ts
export function useGuestCheckout(user: any, cart: any[], totalPrice: number, pickupTime: string, clearCart: () => void, setIsCartOpen: (open: boolean) => void) {
  const handleSendOrderForGuest = async (customerName: string, selectedPickupTime?: string) => {
    if (!user) {
      alert('Devi effettuare l\'accesso o registrarti per inviare l\'ordine!');
      return null;
    }
    if (cart.length === 0) {
      alert('Il carrello è vuoto!');
      return null;
    }

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          customerName: customerName,
          pickupTime: selectedPickupTime || pickupTime,
          items: cart,
          total: totalPrice,
          status: 'In attesa'
        })
      });

      if (response.ok) {
        const data = await response.json();
        alert('Ordine inviato con successo al pizzaiolo! 🍕');
        clearCart();
        setIsCartOpen(false);
        return data.orderId || Date.now();
      } else {
        alert('Errore durante l\'invio dell\'ordine.');
        return null;
      }
    } catch (err) {
      console.error(err);
      alert('Errore di connessione.');
      return null;
    }
  };

  return { handleSendOrderForGuest };
}