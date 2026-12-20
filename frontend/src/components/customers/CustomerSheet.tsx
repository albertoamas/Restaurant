import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { OrderStatus, type CustomerDto, type CustomerStatsDto, type OrderDto } from '@pos/shared';
import { ordersApi } from '../../api/orders.api';
import { customersApi } from '../../api/customers.api';
import { Modal } from '../ui/Modal';
import { TabBar } from '../ui/TabBar';
import { Button, buttonClasses } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Skeleton } from '../ui/Skeleton';
import { ORDER_STATUS_UI } from '../orders/order-status';
import { bs } from '../../utils/money';
import { internationalPhone } from '../../utils/phone';
import { whatsappUrl } from '../../utils/billing-messages';
import { orderStamp, profileDate } from '../../utils/customer-profile';
import { queryKeys } from '../../lib/query-keys';
import { handleApiError } from '../../utils/api-error';
import { CustomerFields, useCustomerDraft } from './CustomerForm';

const HISTORY_PAGE = 10;
const PANEL_ID = 'customer-sheet-panel';

type Tab = 'data' | 'history';

/** Pedidos del cliente, de a páginas. Se piden al abrir la ficha: dan el total de la pestaña. */
function useCustomerOrders(customerId: string) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.customerOrders(customerId),
    queryFn:  ({ pageParam }) => ordersApi.getAll({ customerId, page: pageParam, limit: HISTORY_PAGE }),
    initialPageParam: 1,
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + p.data.length, 0);
      return loaded < last.total ? all.length + 1 : undefined;
    },
  });
  const orders = useMemo(() => query.data?.pages.flatMap((p) => p.data) ?? [], [query.data]);
  return { ...query, orders, total: query.data?.pages[0]?.total };
}

type CustomerOrders = ReturnType<typeof useCustomerOrders>;

/** Una fila de la ficha: etiqueta a la izquierda, valor a la derecha. */
function Field({ label, children, action }: { label: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-4 py-2">
      <dt className="w-32 shrink-0 text-label text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-body text-main">{children}</dd>
      {action}
    </div>
  );
}

/** Datos del cliente: contacto y lo que la fila de la lista no trae. Lo que falta no ocupa fila. */
function DataTab({ customer }: { customer: CustomerStatsDto }) {
  const { data: summary } = useQuery({
    queryKey: queryKeys.customerSummary(customer.id),
    queryFn:  () => customersApi.getSummary(customer.id),
  });
  const waPhone = internationalPhone(customer.phone);
  const hasContact = Boolean(customer.phone || customer.email || customer.notes);

  return (
    <div className="divide-y divide-line">
      {hasContact && (
        <dl className="pb-3">
          {customer.phone && (
            <Field
              label="Teléfono"
              action={waPhone && (
                <a
                  href={whatsappUrl(waPhone, '')}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'shrink-0' })}
                >
                  WhatsApp
                </a>
              )}
            >
              <span className="tabular-nums">{customer.phone}</span>
            </Field>
          )}
          {customer.email && <Field label="Correo">{customer.email}</Field>}
          {customer.notes && <Field label="Notas"><span className="whitespace-pre-line">{customer.notes}</span></Field>}
        </dl>
      )}
      <dl className={hasContact ? 'pt-3' : ''}>
        {summary ? (
          <>
            <Field label="Cliente desde">{profileDate(summary.customerSince)}</Field>
            {summary.averageTicket !== null && (
              <Field label="Ticket promedio"><span className="tabular-nums">{bs(summary.averageTicket)}</span></Field>
            )}
            {summary.favoriteProduct && <Field label="Pide seguido">{summary.favoriteProduct}</Field>}
          </>
        ) : (
          [0, 1, 2].map((i) => (
            <Field key={i} label={['Cliente desde', 'Ticket promedio', 'Pide seguido'][i]}>
              <Skeleton variant="text" w="45%" />
            </Field>
          ))
        )}
      </dl>
    </div>
  );
}

/** Un pedido como ticket: cuándo y cuánto arriba, los productos uno por línea debajo. */
function OrderTicket({ order }: { order: OrderDto }) {
  const cancelled = order.status === OrderStatus.CANCELLED;
  // Solo se aclara lo que no es lo normal (entregado y cobrado).
  const note = cancelled ? null
    : order.status !== OrderStatus.DELIVERED ? ORDER_STATUS_UI[order.status].label
    : !order.isPaid ? 'Sin cobrar' : null;

  return (
    <li className="py-4">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-body font-semibold text-main tabular-nums">{orderStamp(order.createdAt)}</p>
        {cancelled ? (
          <p className="text-label font-semibold text-muted">Cancelado</p>
        ) : (
          <p className="text-body font-semibold text-main tabular-nums">
            {note && <span className="mr-2 text-label font-normal text-muted">{note}</span>}
            {bs(order.total)}
          </p>
        )}
      </div>
      <ul className={`mt-1.5 space-y-0.5 text-label ${cancelled ? 'text-muted line-through' : 'text-soft'}`}>
        {order.items.map((i) => (
          <li key={i.id} className="flex gap-3">
            <span className="w-6 shrink-0 text-right tabular-nums">{i.quantity}</span>
            <span className="min-w-0">{i.productName}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

function HistoryTab({ history }: { history: CustomerOrders }) {
  const { orders, total = 0, isPending, hasNextPage, isFetchingNextPage, fetchNextPage } = history;

  if (isPending) {
    return <div className="space-y-4 py-4">{[0, 1, 2].map((i) => <Skeleton key={i} variant="rect" h="72px" />)}</div>;
  }
  if (orders.length === 0) {
    return <p className="py-10 text-center text-body text-muted">Todavía no tiene pedidos.</p>;
  }

  const more = Math.min(total - orders.length, HISTORY_PAGE);

  return (
    <div className="-my-5">
      <ul className="divide-y divide-line">
        {orders.map((o) => <OrderTicket key={o.id} order={o} />)}
      </ul>
      {hasNextPage && (
        <div className="flex justify-center border-t border-line py-4">
          <Button variant="secondary" size="sm" onClick={() => { void fetchNextPage(); }} loading={isFetchingNextPage}>
            Ver {more} {more === 1 ? 'pedido' : 'pedidos'} más
          </Button>
        </div>
      )}
    </div>
  );
}
/**
 * Ficha del cliente en dos pestañas: sus datos y su historial de pedidos. Gastado, compras y
 * última compra no se repiten: ya están en la fila de la lista.
 *
 * Editar se hace en la misma ventana: el contenido pasa a ser el formulario (los mismos campos que
 * "Nuevo cliente"). Mientras se edita, cerrar (Escape, la X o el clic afuera) cancela la edición:
 * lo escrito no se pierde por accidente junto con la ficha.
 */
export function CustomerSheet({ customer, onClose, onSaved, onDelete }: {
  customer: CustomerStatsDto;
  onClose: () => void;
  /** Datos guardados desde la edición, para que la página actualice la ficha y la lista. */
  onSaved: (updated: CustomerDto) => void;
  onDelete: () => void;
}) {
  const [tab, setTab] = useState<Tab>('data');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const draft = useCustomerDraft(customer);
  const formId = useId();
  const history = useCustomerOrders(customer.id);
  const panel = useRef<HTMLDivElement>(null);

  // Cada vista empieza arriba: el scroll de una no pasa a la otra.
  useEffect(() => {
    panel.current?.closest('[data-modal-body]')?.scrollTo({ top: 0 });
  }, [tab, editing]);

  const startEditing = () => { draft.reset(customer); setEditing(true); };

  const save = async () => {
    setSaving(true);
    try {
      const updated = await customersApi.update(customer.id, draft.toUpdate());
      toast.success('Cliente actualizado');
      onSaved(updated);
      setEditing(false);
    } catch (err) {
      handleApiError(err, 'Error al guardar el cliente');
    } finally {
      setSaving(false);
    }
  };

  const historyLabel = history.total === undefined ? 'Historial' : `Historial (${history.total})`;

  if (editing) {
    return (
      <Modal
        isOpen
        onClose={() => { if (!saving) setEditing(false); }}
        size="lg"
        title="Editar cliente"
        footer={
          // `key` distinta en cada modo: sin ella React reutiliza el botón "Editar" como "Guardar"
          // (type=submit) durante el mismo clic y el navegador envía el formulario sin tocarlo.
          <div key="edit-footer" className="flex items-center justify-between gap-3">
            <Button type="button" variant="ghost" onClick={() => setEditing(false)} disabled={saving}>Cancelar</Button>
            <Button type="submit" form={formId} loading={saving} disabled={!draft.valid}>Guardar</Button>
          </div>
        }
      >
        <div ref={panel}>
          <CustomerFields id={formId} draft={draft} onSubmit={() => { void save(); }} />
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="lg"
      title={customer.name}
      subheader={
        <TabBar<Tab>
          label="Secciones del cliente"
          panelId={PANEL_ID}
          value={tab}
          onChange={setTab}
          items={[{ value: 'data', label: 'Datos' }, { value: 'history', label: historyLabel }]}
        />
      }
      footer={tab === 'data' && (
        <div key="view-footer" className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onDelete}
            className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-body font-semibold text-red-700 transition-colors hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 dark:text-red-400"
          >
            <Icon name="trash" size={16} /> Eliminar
          </button>
          <Button onClick={startEditing}>Editar</Button>
        </div>
      )}
    >
      <div ref={panel} id={PANEL_ID} role="tabpanel" aria-label={tab === 'data' ? 'Datos' : 'Historial'}>
        {tab === 'data' ? <DataTab customer={customer} /> : <HistoryTab history={history} />}
      </div>
    </Modal>
  );
}
