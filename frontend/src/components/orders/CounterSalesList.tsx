import type { ReactNode } from 'react';
import { OrderStatus } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import { useAuth } from '../../context/auth.context';
import { useBranchNames } from '../../hooks/useBranches';
import { Badge } from '../ui/Badge';
import { OrderActionsMenu } from './OrderActionsMenu';
import { paymentSummary } from './OrderCard';
import { formatBoliviaTime } from '../../utils/date';
import { bs } from '../../utils/money';

interface Props {
  orders:         OrderDto[];
  onEdit:         (order: OrderDto) => void;
  onStatusChange: (id: string, s: OrderStatus) => void;
}

const products = (o: OrderDto) => o.items.map((i) => `${i.quantity} ${i.productName}`).join(', ');

const TH = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <th scope="col" className={`py-2.5 text-label font-semibold text-soft ${className}`}>{children}</th>
);

/**
 * Ventas del día de un negocio "al momento": una fila por venta cobrada o cancelada, la más nueva
 * arriba. Sin fases ni tiempos de espera; lo cancelado queda tachado.
 */
export function CounterSalesList({ orders, onEdit, onStatusChange }: Props) {
  const { currentBranchId } = useAuth();
  const { branchName } = useBranchNames();
  // Solo en la vista consolidada: con una sucursal fija la etiqueta es ruido.
  const branchOf = (o: OrderDto) => (currentBranchId === null ? branchName(o.branchId) : null);
  const cancelled = (o: OrderDto) => o.status === OrderStatus.CANCELLED;
  const pay = (o: OrderDto) => (cancelled(o) ? <Badge variant="error">Cancelado</Badge> : paymentSummary(o));
  const menu = (o: OrderDto) => <OrderActionsMenu order={o} onEdit={onEdit} onStatusChange={onStatusChange} />;

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface-card shadow-raised">
      {/* Celular */}
      <ul className="divide-y divide-line md:hidden">
        {orders.map((o) => {
          const branch = branchOf(o);
          return (
            <li key={o.id} className={`flex items-start gap-3 px-4 py-3 ${cancelled(o) ? 'text-muted' : ''}`}>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-body font-bold text-main">
                    #{o.orderNumber} <span className="font-normal text-soft tabular-nums">{formatBoliviaTime(o.createdAt)}</span>
                  </span>
                  <span className={`font-display text-body font-extrabold tabular-nums ${cancelled(o) ? 'text-muted line-through' : 'text-main'}`}>{bs(o.total)}</span>
                </div>
                <p className={`mt-0.5 truncate text-label ${cancelled(o) ? 'line-through' : 'text-soft'}`}>{products(o)}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-label text-soft">
                  {pay(o)}
                  {o.customer && <span>{o.customer.name}</span>}
                  {branch && <span>{branch}</span>}
                </p>
              </div>
              {menu(o)}
            </li>
          );
        })}
      </ul>

      {/* Tablet y escritorio */}
      <table className="hidden w-full border-collapse md:table">
        <thead>
          <tr className="border-b border-line bg-surface-2 text-left">
            <TH className="pl-4 pr-3">N°</TH>
            <TH className="px-3">Hora</TH>
            <TH className="px-3">Productos</TH>
            <TH className="px-3">Cliente</TH>
            <TH className="px-3">Pago</TH>
            <TH className="px-3 text-right">Total</TH>
            <th scope="col" className="pl-2 pr-4"><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {orders.map((o) => {
            const branch = branchOf(o);
            const off = cancelled(o);
            return (
              <tr key={o.id} className="transition-colors hover:bg-surface-2">
                <td className={`whitespace-nowrap py-2.5 pl-4 pr-3 text-body font-bold ${off ? 'text-muted' : 'text-main'}`}>#{o.orderNumber}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-label tabular-nums text-soft">
                  {formatBoliviaTime(o.createdAt)}{branch ? `, ${branch}` : ''}
                </td>
                {/* El ancho máximo va en el texto: en una tabla automática, el de la celda se ignora. */}
                <td className="px-3 py-2.5">
                  <span className={`block max-w-[22rem] truncate text-label ${off ? 'text-muted line-through' : 'text-main'}`}>{products(o)}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="block max-w-36 truncate text-label text-soft">{o.customer?.name ?? '-'}</span>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-label text-soft">{pay(o)}</td>
                <td className={`whitespace-nowrap px-3 py-2.5 text-right font-display text-body font-extrabold tabular-nums ${off ? 'text-muted line-through' : 'text-main'}`}>{bs(o.total)}</td>
                <td className="py-1.5 pl-2 pr-4 text-right">{menu(o)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
