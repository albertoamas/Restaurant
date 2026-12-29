import { OrderStatus } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { ItemName } from '../orders/ItemName';
import { NEXT_STEP } from '../orders/order-status';
import { orderTypeLabels } from '../../utils/order';
import { durationLabel, minutesBetween } from '../../utils/date';

/**
 * Desde estos minutos el reloj pasa a ámbar y a rojo ("Demorado"). Solo cambia el reloj: si la
 * comanda entera se pintara, en un día normal toda la pantalla estaría en rojo.
 */
export const WAIT_LATE_MIN    = 10;
export const WAIT_OVERDUE_MIN = 20;

/** Franja y etiqueta de la fase: los mismos tonos que las tarjetas de Pedidos. */
const PHASE: Partial<Record<OrderStatus, { band: string; chip: string; label: string }>> = {
  [OrderStatus.PENDING]:   { band: 'bg-warning', chip: 'bg-warning-soft text-warning-text', label: 'Nuevo' },
  [OrderStatus.PREPARING]: { band: 'bg-info',    chip: 'bg-info-soft text-info-text',       label: 'Preparando' },
};

export function waitLevel(minutes: number): 'ok' | 'late' | 'overdue' {
  if (minutes >= WAIT_OVERDUE_MIN) return 'overdue';
  if (minutes >= WAIT_LATE_MIN) return 'late';
  return 'ok';
}

const TIMER_TEXT = { ok: 'text-main', late: 'text-warning-text', overdue: 'text-danger-text' } as const;

interface KitchenCardProps {
  order: OrderDto;
  /** Hora actual compartida por todas las comandas (se recalcula cada pocos segundos). */
  now: number;
  /** El pendiente más antiguo: es el que toca preparar. */
  isNext?: boolean;
  onAction: (id: string, status: OrderStatus) => void;
}

/**
 * Comanda del tablero de cocina: se lee de lejos y tiene una sola acción, del color de la fase
 * (la misma que el siguiente paso en Pedidos). Sigue el tema de la app: en oscuro no encandila.
 */
export function KitchenCard({ order, now, isNext = false, onAction }: KitchenCardProps) {
  const minutes = minutesBetween(order.createdAt, now);
  const level = waitLevel(minutes);
  const phase = PHASE[order.status];
  const step = NEXT_STEP[order.status];

  return (
    <article
      aria-label={`Pedido #${order.orderNumber}`}
      className={[
        'flex flex-col overflow-hidden rounded-card border bg-surface-card shadow-raised animate-slide',
        isNext ? 'border-warning ring-2 ring-inset ring-warning' : 'border-line',
      ].join(' ')}
    >
      {phase && <div aria-hidden="true" className={`h-1.5 shrink-0 ${phase.band}`} />}

      <header className="flex items-start gap-3 px-4 pt-3 pb-2.5">
        <h3 className="shrink-0 font-display text-[46px] font-extrabold leading-[0.9] text-main tabular-nums">
          <span className="mr-px text-[24px] text-muted">#</span>{order.orderNumber}
        </h3>
        <div className="flex min-w-0 flex-col gap-1 pt-0.5">
          {isNext && <span className="font-display text-label font-extrabold uppercase tracking-wider text-warning-text">Siguiente</span>}
          <div className="flex flex-wrap gap-1.5">
            {phase && !isNext && (
              <span className={`rounded-full px-2.5 py-0.5 text-caption font-semibold ${phase.chip}`}>{phase.label}</span>
            )}
            <Badge>{orderTypeLabels[order.type]}</Badge>
          </div>
          {order.customer && <span className="truncate text-label text-muted">{order.customer.name}</span>}
        </div>
        <div className="ml-auto shrink-0 text-right" aria-label={`Esperando ${durationLabel(minutes)}${level === 'overdue' ? ', demorado' : ''}`}>
          <span className={`block font-display text-[30px] font-extrabold leading-none tabular-nums ${TIMER_TEXT[level]}`}>{minutes < 1 ? '0 min' : durationLabel(minutes)}</span>
          {level === 'overdue'
            ? <span className="text-caption font-bold text-danger-text">Demorado</span>
            : <span className="text-caption text-muted">Esperando</span>}
        </div>
      </header>

      <ul className="mx-4 border-t border-dashed border-line-strong py-1.5">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-baseline gap-3 py-1.5 [&+&]:border-t [&+&]:border-surface-2">
            <span className="inline-flex h-8 min-w-9 shrink-0 translate-y-1 items-center justify-center rounded-control bg-surface-2 px-1.5 font-display text-heading font-extrabold text-main tabular-nums">
              {item.quantity}
            </span>
            <ItemName item={item} className="text-[21px] font-semibold leading-tight text-main" optionsClass="text-[19px] text-soft" />
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="mx-4 mb-2 flex items-start gap-2 rounded-control border border-warning-line bg-warning-soft px-3 py-2.5 text-body text-warning-text">
          <Icon name="chat" size={18} className="mt-0.5 shrink-0" />
          <span><span className="font-bold">Nota:</span> {order.notes}</span>
        </p>
      )}

      {step && (
        <div className="mt-auto px-4 pt-2 pb-4">
          <Button
            variant={step.variant}
            size="xl"
            fullWidth
            onClick={() => onAction(order.id, step.status)}
            aria-label={`${step.label}, pedido #${order.orderNumber}`}
          >
            <Icon name={step.icon} size={20} />
            {step.label}
          </Button>
        </div>
      )}
    </article>
  );
}
