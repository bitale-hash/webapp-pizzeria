import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { orderId, itemsToPay } = body; 
    // itemsToPay è un array di oggetti: [{ orderItemId: number, quantityToPay: number }]

    if (!orderId || !itemsToPay || !Array.isArray(itemsToPay)) {
      return NextResponse.json({ success: false, error: 'Dati di pagamento non validi.' }, { status: 400 });
    }

    // Aggiorna la quantità pagata per ciascun articolo specificato
    for (const payment of itemsToPay) {
      const { orderItemId, quantityToPay } = payment;

      // Recupera l'articolo attuale per verificare i limiti
      const currentItem = await prisma.orderItem.findUnique({
        where: { id: Number(orderItemId) }
      });

      if (currentItem) {
        const newQuantityPaid = Math.min(currentItem.quantity, currentItem.quantityPaid + Number(quantityToPay));

        await prisma.orderItem.update({
          where: { id: Number(orderItemId) },
          data: { quantityPaid: newQuantityPaid }
        });
      }
    }

    // Controlla se l'intero ordine è stato saldato
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true }
    });

    const isFullyPaid = order?.items.every(item => item.quantityPaid >= item.quantity);

    if (isFullyPaid) {
      // Se tutto è pagato, aggiorna lo stato dell'ordine a completato
      await prisma.order.update({
        where: { id: orderId },
        data: { status: 'completed' }
      });
    }

    return NextResponse.json({ success: true, message: 'Pagamento parziale registrato con successo!' });
  } catch (error: any) {
    console.error('❌ ERRORE PATCH /api/orders/pay:', error);
    return NextResponse.json({ success: false, error: 'Errore durante la registrazione del pagamento.' }, { status: 500 });
  }
}