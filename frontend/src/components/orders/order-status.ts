import { OrderStatus } from '@pos/shared';
import type { IconName } from '../ui/Icon';
import type { ButtonVariant } from '../ui/Button';
import { TONE, type Tone } from '../ui/tone';

/**
 * Un tono por fase del pedido, el mismo en la etiqueta, el borde de la tarjeta, la barra de
 * progreso y el botón que lleva a esa fase: pendiente ámbar, preparando azul, entregado verde,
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

/** Siguiente paso de un pedido activo: el botón toma el color de la fase a la que lleva. */
export const NEXT_STEP: Partial<Record<OrderStatus, { label: string; status: OrderStatus; icon: IconName; variant: ButtonVariant }>> = {
  [OrderStatus.PENDING]:   { label: 'Iniciar preparación',   status: OrderStatus.PREPARING, icon: 'flame', variant: 'info' },
  [OrderStatus.PREPARING]: { label: 'Marcar como entregado', status: OrderStatus.DELIVERED, icon: 'check', variant: 'success' },
};
