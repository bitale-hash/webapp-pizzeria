// src/lib/cleanupOrders.ts 
import { prisma } from './prisma';

export async function cleanupCompletedOrders() {
  try {
    const [daysSetting, hoursSetting] = await Promise.all([
      prisma.setting.findUnique({
        where: { key: 'completed_orders_retention_days' },
      }),
      prisma.setting.findUnique({
        where: { key: 'completed_orders_retention_hours' },
      }),
    ]);

    let retentionHours = 2160; // Default: 90 giorni in ore

    if (daysSetting) {
      const parsedDays = Number(daysSetting.value);
      if (Number.isFinite(parsedDays) && parsedDays >= 0) {
        retentionHours = parsedDays * 24;
      }
    } else if (hoursSetting) {
      const parsedHours = Number(hoursSetting.value);
      if (Number.isFinite(parsedHours) && parsedHours >= 0) {
        retentionHours = parsedHours;
      }
    }

    const cutoffDate = new Date(Date.now() - retentionHours * 60 * 60 * 1000);

    const deletedOrders = await prisma.order.deleteMany({
      where: {
        status: 'completed',
        createdAt: {
          lte: cutoffDate,
        },
      },
    });

    console.log(
      `[Pulizia Automatica]: Eliminati ${deletedOrders.count} ordini completati (soglia: ${retentionHours}h).`
    );
    return { success: true, deletedCount: deletedOrders.count };
  } catch (error) {
    console.error('Errore durante la pulizia automatica degli ordini:', error);
    return { success: false, error };
  }
}