import { OrderStatus } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import { cancellationSummary, orderTypeLabels } from '../../utils/order';
import { durationLabel, formatBoliviaTime, minutesBetween, timeAgo } from '../../utils/date';
import { Icon } from '../ui/Icon';
import { OrderNumber } from '../ui/OrderNumber';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Stamp } from '../ui/Stamp';
import { OrderStatusBadge } from './OrderStatusBadge';
import { NEXT_STEP, ORDER_STATUS_UI, ORDER_STEPS } from './order-status';
import { OrderActionsMenu, ACTIVE_STATUSES } from './OrderActionsMenu';
import { paymentMethodLabel } from '../pos/PaymentMethodSection';
import { useAuth } from '../../context/auth.context';
import { useBranchNames } from '../../hooks/useBranches';
import { useNow } from '../../hooks/useNow';
import { bs } from '../../utils/money';

/** A partir de estos minutos el tiempo de espera pasa a ámbar y a rojo. */
const WAIT_WARNING_MIN = 5;
const WAIT_URGENT_MIN  = 10;

function WaitTime({ createdAt }: { createdAt: string }) {
  const now = useNow();
  const minutes = minutesBetween(createdAt, now);
  const tone = minutes >= WAIT_URGENT_MIN
    ? 'text-danger-text font-semibold'
    : minutes >= WAIT_WARNING_MIN
      ? 'text-warning-text font-semibold'
      : 'text-soft';
  return (
    <span className={`inline-flex items-center gap-1 text-label ${tone}`}>
      <Icon name="clock" size={14} className="shrink-0" />
      {timeAgo(createdAt, now)}
    </span>
  );
}

/** Barra de tres tramos (Pendiente, Preparando, Entregado) pintada hasta la fase actual. */
function OrderProgress({ status }: { status: OrderStatus }) {
  const current = ORDER_STEPS.findIndex((s) => s.status === status);
  const ui = ORDER_STATUS_UI[status];
  return (
    <div className="mt-3" role="img" aria-label={`Fase ${current + 1} de ${ORDER_STEPS.length}: ${ORDER_STEPS[current].label}`}>
      <div className="grid grid-cols-3 gap-1">
        {ORDER_STEPS.map((step, i) => (
          <span key={step.status} className={`h-1.5 rounded-full ${i <= current ? ui.bar : 'bg-surface-3'}`} />
        ))}
      </div>
      <div className="mt-1 grid grid-cols-3 gap-1 text-caption">
        {ORDER_STEPS.map((step, i) => (
          <span
            key={step.status}
            className={i === current ? `font-semibold ${ui.text}` : i < current ? 'text-soft' : 'text-muted'}
          >
            {step.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** "Efectivo" o "Efectivo y QR" (pago dividido). */
export function paymentSummary(order: OrderDto): string {
  return order.payments.length > 0
    ? order.payments.map((p) => paymentMethodLabel(p.method)).join(' y ')
    : '-';
}

/** Momento del pedido fuera de la espera activa: entregado (y cuánto tardó) o creado. */
function orderMoment(order: OrderDto): string {
  return order.status === OrderStatus.DELIVERED
    ? `Entregado ${formatBoliviaTime(order.updatedAt)}, tardó ${durationLabel(minutesBetween(order.createdAt, order.updatedAt))}`
    : `Creado ${formatBoliviaTime(order.createdAt)}`;
}

interface OrderCardProps {
  order: OrderDto;
  onStatusChange: (id: string, s: OrderStatus, reason?: string) => void;
  onPayOrder: (order: OrderDto) => void;
  onEdit: (order: OrderDto) => void;
  onAddItems: (order: OrderDto) => void;
  /** Negocio "al momento": sin barra de fases ni espera; el pedido sin cobrar admite "+". */
  counter?: boolean;
}

/**
 * Pedido abierto en la vista Operación, como un ticket: número, espera, productos, línea de tiempo
 * y una sola acción fuerte del color de su fase (siguiente paso o cobrar), más "+" y "Más".
 */
export function OrderCard({ order, onStatusChange, onPayOrder, onEdit, onAddItems, counter = false }: OrderCardProps) {
  const { currentBranchId } = useAuth();
  const { branchName } = useBranchNames();

  const isCancelled  = order.status === OrderStatus.CANCELLED;
  const needsPayment = !order.isPaid && !isCancelled;
  const isActive     = ACTIVE_STATUSES.has(order.status) || (counter && needsPayment);
  const next         = counter ? undefined : NEXT_STEP[order.status];
  const hasActions   = Boolean(next) || needsPayment;
  // Solo en la vista consolidada: con una sucursal fija la etiqueta es ruido.
  const branchLabel = currentBranchId === null ? branchName(order.branchId) : null;

  return (
    <article
      aria-label={`Pedido #${order.orderNumber}`}
      className={[
        // Columna flexible: la línea de tiempo y las acciones van al pie, alineadas en toda la fila.
        '@container flex h-full flex-col rounded-card border border-line border-l-4 bg-surface-card shadow-raised p-4 animate-fade',
        ORDER_STATUS_UI[order.status].accent,
        isCancelled ? 'opacity-70' : '',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-main"><OrderNumber value={order.orderNumber} /></h3>
            <Badge>{orderTypeLabels[order.type]}</Badge>
            {branchLabel && <Badge>{branchLabel}</Badge>}
          </div>
          <div className="mt-1">
            {counter
              ? <span className="text-label text-soft">{formatBoliviaTime(order.createdAt)}</span>
              : isActive ? <WaitTime createdAt={order.createdAt} /> : <span className="text-label text-soft">{orderMoment(order)}</span>}
          </div>
        </div>
        {/* El estado de un pedido activo lo dice la barra; solo el cancelado (sin barra) lleva etiqueta. */}
        {isCancelled && <OrderStatusBadge status={order.status} />}
      </div>

      {/* Uno por línea, con la cantidad adelante: se lee como la comanda. */}
      <ul className="mt-3 space-y-0.5 text-body text-main">
        {order.items.map((item) => (
          <li key={item.id} className="flex gap-2">
            <span className="w-6 shrink-0 font-semibold tabular-nums">{item.quantity}</span>
            <span className="min-w-0">{item.productName}</span>
          </li>
        ))}
      </ul>

      {(order.customer || order.notes) && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-label text-soft">
          {order.customer && (
            <span className="inline-flex items-center gap-1.5"><Icon name="user" size={14} />{order.customer.name}</span>
          )}
          {order.notes && (
            <span className="inline-flex items-center gap-1.5"><Icon name="chat" size={14} />{order.notes}</span>
          )}
        </div>
      )}

      <div className="mt-auto">
        {!isCancelled && !counter && <OrderProgress status={order.status} />}

        <div className="mt-4 pt-3 border-t border-line">
          <div className="flex items-center justify-between gap-3">
            <span className="text-heading font-extrabold text-main font-display">{bs(order.total)}</span>
            <div className="flex items-center gap-2">
              {needsPayment ? <Badge variant="warning">Sin cobrar</Badge>
                : order.isPaid ? <span className="text-label text-soft">{paymentSummary(order)}</span>
                : null}
              {/* Pedido cerrado (entregado y cobrado, o cancelado): solo queda el menú, junto al total. */}
              {!hasActions && <OrderActionsMenu order={order} onEdit={onEdit} onStatusChange={onStatusChange} />}
            </div>
          </div>

          {/* Una sola acción llena, del color de la fase; Cobrar secundario con borde y Añadir como "+". */}
          {hasActions && (
            <div className="mt-3 flex gap-2">
              {next ? (
                <Button variant={next.variant} className="min-w-0 flex-1 whitespace-nowrap" onClick={() => onStatusChange(order.id, next.status)}>
                  <Icon name={next.icon} size={17} />
                  {next.label}
                </Button>
              ) : needsPayment && (
                <Button variant="success" className="min-w-0 flex-1 whitespace-nowrap" onClick={() => onPayOrder(order)}>
                  <Icon name="cash" size={17} />
                  Cobrar
                </Button>
              )}
              {next && needsPayment && (
                // En una tarjeta angosta queda solo el ícono, como "+": así la acción principal no se aprieta.
                <Button variant="secondary" className="shrink-0 px-3" aria-label="Cobrar" title="Cobrar" onClick={() => onPayOrder(order)}>
                  <Icon name="cash" size={17} />
                  <span className="hidden @min-[21rem]:inline">Cobrar</span>
                </Button>
              )}
              {isActive && (
                <Button variant="secondary" className="w-11 shrink-0 px-0" aria-label="Añadir productos" title="Añadir productos" onClick={() => onAddItems(order)}>
                  <Icon name="plus" size={20} strokeWidth={2} />
                </Button>
              )}
              <OrderActionsMenu order={order} onEdit={onEdit} onStatusChange={onStatusChange} />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Pedido terminado (entregado y cobrado, o cancelado): completo y del mismo tamaño que los demás,
 * pero como un ticket ya cerrado. Papel sin sombra, borde punteado, un sello en vez de la línea de
 * tiempo y sin acciones: solo el menú, para editar o reimprimir.
 */
export function OrderClosedCard({ order, onEdit, onStatusChange, counter = false }: Pick<OrderCardProps, 'order' | 'onEdit' | 'onStatusChange' | 'counter'>) {
  const { currentBranchId } = useAuth();
  const { branchName } = useBranchNames();
  const isCancelled = order.status === OrderStatus.CANCELLED;
  // Solo en la vista consolidada: con una sucursal fija la etiqueta es ruido.
  const branchLabel = currentBranchId === null ? branchName(order.branchId) : null;
  return (
    <article
      aria-label={`Pedido #${order.orderNumber}`}
      className="flex h-full flex-col rounded-card border border-dashed border-line-strong bg-surface-2 p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-soft"><OrderNumber value={order.orderNumber} /></h3>
            <Badge>{orderTypeLabels[order.type]}</Badge>
            {branchLabel && <Badge>{branchLabel}</Badge>}
          </div>
          {/* "Al momento" no hay entrega que medir: solo la hora de la venta. */}
          <p className="mt-1 text-label text-muted">{counter ? formatBoliviaTime(order.createdAt) : orderMoment(order)}</p>
        </div>
        <Stamp tone={isCancelled ? 'danger' : 'success'}>{isCancelled ? 'Cancelado' : 'Cobrado'}</Stamp>
      </div>

      <ul className="mt-3 space-y-0.5 text-body text-soft">
        {order.items.map((item) => (
          <li key={item.id} className="flex gap-2">
            <span className="w-6 shrink-0 font-semibold tabular-nums">{item.quantity}</span>
            <span className="min-w-0">{item.productName}</span>
          </li>
        ))}
      </ul>
      {order.customer && (
        <p className="mt-2 inline-flex items-center gap-1.5 text-label text-muted"><Icon name="user" size={14} />{order.customer.name}</p>
      )}

      {isCancelled && <p className="mt-2 text-label text-muted break-words">{cancellationSummary(order)}</p>}

      <div className="mt-auto flex items-center justify-between gap-3 pt-3">
        <span className={`font-display text-heading font-extrabold ${isCancelled ? 'text-muted line-through' : 'text-soft'}`}>{bs(order.total)}</span>
        <div className="flex items-center gap-2">
          {!isCancelled && <span className="text-label text-muted">{paymentSummary(order)}</span>}
          <OrderActionsMenu order={order} onEdit={onEdit} onStatusChange={onStatusChange} />
        </div>
      </div>
    </article>
  );
}
