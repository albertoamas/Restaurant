import { OrderStatus } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import type { IconName } from '../ui/Icon';
import type { ButtonVariant } from '../ui/Button';
import { TONE, type Tone } from '../ui/tone';

/**
 * Un tono por fase del pedido, el mismo en la etiqueta, el borde de la tarjeta, la barra de
 * progreso y el botón de la acción que toca en esa fase: pendiente ámbar, preparando azul, entregado verde,
 * cancelado bermellón. Los colores salen del mapa único `ui/tone.ts`.
 */
const ui = (label: string, tone: Tone) => ({
  label,
  badge: TONE[tone].badge,
  dot: TONE[tone].dot,
  accent: TONE[tone].strip,
  bar: TONE[tone].bar,
  text: TONE[tone].text,
});

export const ORDER_STATUS_UI: Record<OrderStatus, {
  label: string;
  badge: string;
  dot: string;
  /** Borde izquierdo de la tarjeta. */
  accent: string;
  /** Relleno de la barra de progreso y texto de la fase actual. */
  bar: string;
  text: string;
}> = {
  [OrderStatus.PENDING]:   ui('Pendiente', 'warning'),
  [OrderStatus.PREPARING]: ui('Preparando', 'info'),
  [OrderStatus.DELIVERED]: ui('Entregado', 'success'),
  [OrderStatus.CANCELLED]: ui('Cancelado', 'danger'),
};

/** Fases que recorre un pedido, en orden, para la barra de progreso. Mismos nombres que los filtros. */
export const ORDER_STEPS = [
  { status: OrderStatus.PENDING,   label: 'Pendiente' },
  { status: OrderStatus.PREPARING, label: 'Preparando' },
  { status: OrderStatus.DELIVERED, label: 'Entregado' },
] as const;

/**
 * Siguiente paso de un pedido activo. El botón toma el color de la fase en la que está el pedido,
 * así cada tarjeta queda de un solo color: pendiente "Preparar" ámbar, preparando "Entregar" azul.
 */
export const NEXT_STEP: Partial<Record<OrderStatus, { label: string; status: OrderStatus; icon: IconName; variant: ButtonVariant }>> = {
  [OrderStatus.PENDING]:   { label: 'Preparar', status: OrderStatus.PREPARING, icon: 'flame', variant: 'warning-solid' },
  [OrderStatus.PREPARING]: { label: 'Entregar', status: OrderStatus.DELIVERED, icon: 'check', variant: 'info' },
};

/** Entregado y cobrado, o cancelado: ya no pide nada. */
export function isClosedOrder(order: OrderDto): boolean {
  return order.status === OrderStatus.CANCELLED || (order.status === OrderStatus.DELIVERED && order.isPaid);
}

/**
 * Orden de la vista Operación: primero lo que hay que preparar o entregar (el más viejo arriba),
 * después lo entregado sin cobrar y aparte lo terminado (lo más nuevo arriba).
 */
export function splitOperationOrders(orders: OrderDto[]): { open: OrderDto[]; closed: OrderDto[] } {
  const time = (o: OrderDto) => new Date(o.createdAt).getTime();
  const rank = (o: OrderDto) => (o.status === OrderStatus.DELIVERED ? 1 : 0);
  const open = orders
    .filter((o) => !isClosedOrder(o))
    .sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? time(a) - time(b) : time(b) - time(a)));
  const closed = orders.filter(isClosedOrder).sort((a, b) => time(b) - time(a));
  return { open, closed };
}
