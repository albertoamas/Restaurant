import { OrderType } from '@pos/shared';
import type { OrderDto } from '@pos/shared';

export const orderTypeLabels: Record<OrderType, string> = {
  [OrderType.DINE_IN]: 'Local',
  [OrderType.TAKEOUT]: 'Para llevar',
  [OrderType.DELIVERY]: 'Delivery',
};

/** Quién canceló y por qué. Los pedidos de antes de guardar el dato no tienen ninguno de los dos. */
export function cancellationSummary(order: Pick<OrderDto, 'cancellation'>): string {
  const reason = order.cancellation?.reason ?? 'Sin motivo registrado';
  const who = order.cancellation?.byName;
  return who ? `${who}: ${reason}` : reason;
}
