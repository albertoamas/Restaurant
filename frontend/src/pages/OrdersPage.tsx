import { useState, useEffect, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { OrderFlow, OrderStatus, UserRole } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import { ordersApi } from '../api/orders.api';
import { useNavigate } from 'react-router';
import { Icon } from '../components/ui/Icon';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Skeleton } from '../components/ui/Skeleton';
import { PageShell } from '../components/ui/PageShell';
import { Paged } from '../components/ui/Paged';
import { useOrders } from '../hooks/useOrders';
import { useOrderHistory } from '../hooks/useOrderHistory';
import { useOrderCounts } from '../hooks/useOrderCounts';
import { useSellsHere } from '../hooks/useSellsHere';
import { today } from '../utils/date';
import { toBoliviaDateString } from '../utils/timezone';
import toast from 'react-hot-toast';
import { handleApiError } from '../utils/api-error';
import { OrderCard, OrderClosedCard } from '../components/orders/OrderCard';
import { OrderHistoryTable } from '../components/orders/OrderHistoryTable';
import { PayOrderModal } from '../components/orders/PayOrderModal';
import { OrderSuccessModal } from '../components/pos/OrderSuccessModal';
import { EditOrderModal } from '../components/orders/EditOrderModal';
import { useAuth } from '../context/auth.context';
import { AddItemsToOrderModal } from '../components/orders/AddItemsToOrderModal';
import { queryKeys } from '../lib/query-keys';
import { useSettingsStore } from '../store/settings.store';

/** Columnas de al menos 18rem: en una pantalla ancha entran cuatro tarjetas, en celular una. */
const ORDER_GRID = 'grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,18rem),1fr))]';

type ActiveTab = 'operation' | 'history';

/** 'all' en el control; '' hacia los hooks (sin filtro de estado). */
const ALL = 'all';
const toFilter = (v: string) => (v === ALL ? '' : v);

const historyStatusFilters = [
  { value: ALL,                   label: 'Todos'      },
  { value: OrderStatus.PENDING,   label: 'Pendientes' },
  { value: OrderStatus.PREPARING, label: 'Preparando' },
  { value: OrderStatus.DELIVERED, label: 'Entregados' },
  { value: OrderStatus.CANCELLED, label: 'Cancelados' },
];

function sevenDaysAgo(): string {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  return toBoliviaDateString(d);
}

export function OrdersPage() {
  const queryClient = useQueryClient();
  const { currentBranchId, user } = useAuth();
  const allowCortesia = user?.role === UserRole.OWNER;
  // Al momento los pedidos nacen entregados: Operación es "Por cobrar" y la lista de ventas.
  const counter = useSettingsStore((s) => s.orderFlow) === OrderFlow.COUNTER;

  const [activeTab, setActiveTab] = useState<ActiveTab>('operation');

  // ── Shared modal state ────────────────────────────────────────────────────
  const [payingOrder,       setPayingOrder]       = useState<OrderDto | null>(null);
  const [paidOrder,         setPaidOrder]         = useState<OrderDto | null>(null);
  const [editingOrder,      setEditingOrder]      = useState<OrderDto | null>(null);
  const [addingItemsOrder,  setAddingItemsOrder]  = useState<OrderDto | null>(null);

  // ── Operation tab state ───────────────────────────────────────────────────
  const [date,         setDate]         = useState(today());
  const [statusChoice, setStatusChoice] = useState<string>(ALL);
  const statusFilter = counter ? '' : toFilter(statusChoice);
  const { open, closed, closedTotal, closedPager, isWholeDay, loading, applyOrder, fetchOrders } =
    useOrders(date, statusFilter, currentBranchId);
  const dayOrders = useMemo(() => [...open, ...closed], [open, closed]);
  const { counts, refreshCounts } = useOrderCounts({
    date, branchId: currentBranchId, loaded: dayOrders, loadedIsWholeDay: isWholeDay,
  });
  const navigate = useNavigate();
  const sellsHere = useSellsHere();

  // ── History tab state ─────────────────────────────────────────────────────
  const [historyFrom,    setHistoryFrom]    = useState(sevenDaysAgo);
  const [historyTo,      setHistoryTo]      = useState(today);
  const [historyChoice,  setHistoryChoice]  = useState<string>(ALL);
  const historyStatus = toFilter(historyChoice);
  const [searchInput,    setSearchInput]    = useState('');
  const [debouncedQ,     setDebouncedQ]     = useState('');

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(searchInput), 300);
    return () => clearTimeout(id);
  }, [searchInput]);

  const {
    orders: historyOrders, loading: historyLoading, pager: historyPager,
  } = useOrderHistory({
    fromDate: historyFrom,
    toDate:   historyTo,
    q:        debouncedQ,
    status:   historyStatus,
    branchId: currentBranchId,
  });

  // ── Shared mutations ──────────────────────────────────────────────────────
  const invalidateHistory = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.orderHistoryAll });
    refreshCounts();
  };

  const handleStatusChange = async (orderId: string, newStatus: OrderStatus, reason?: string) => {
    const order = [...dayOrders, ...historyOrders].find((o) => o.id === orderId);
    if (order) applyOrder({ ...order, status: newStatus });
    try {
      applyOrder(await ordersApi.updateStatus(orderId, newStatus, reason));
      toast.success(newStatus === OrderStatus.CANCELLED ? 'Pedido cancelado' : 'Estado actualizado');
      invalidateHistory();
    } catch (err) {
      handleApiError(err, 'Error al actualizar');
      fetchOrders();
    }
  };

  const handlePaid = (order: OrderDto) => {
    setPayingOrder(null);
    setPaidOrder(order);
    applyOrder(order);
    invalidateHistory();
  };

  const handleEditSaved = (updated: OrderDto) => {
    setEditingOrder(null);
    applyOrder(updated);
    invalidateHistory();
  };

  const handleItemsAdded = (updated: OrderDto) => {
    setAddingItemsOrder(null);
    applyOrder(updated);
    invalidateHistory();
  };

  const operationFilters = [
    { value: ALL,                   label: 'Todos',      count: counts?.all },
    { value: OrderStatus.PENDING,   label: 'Pendientes', count: counts?.pending },
    { value: OrderStatus.PREPARING, label: 'Preparando', count: counts?.preparing },
    { value: OrderStatus.DELIVERED, label: 'Entregados', count: counts?.delivered },
  ];

  const isToday = date === today();

  const loadingList = (
    <div className={ORDER_GRID} aria-busy="true">
      <Skeleton variant="card" />
      <Skeleton variant="card" />
    </div>
  );

  return (
    <PageShell>
      <PageHeader
        title="Pedidos"
        actions={
          <SegmentedControl
            label="Vista de pedidos"
            value={activeTab}
            onChange={setActiveTab}
            options={[{ value: 'operation', label: 'Operación' }, { value: 'history', label: 'Historial' }]}
          />
        }
      >
        {activeTab === 'operation' ? (
          <div className="flex flex-col md:flex-row md:items-end gap-3">
            <div className="md:w-48">
              <Input type="date" label="Fecha" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            {!counter && (
              <SegmentedControl
                label="Estado del pedido"
                wrap
                value={statusChoice}
                onChange={setStatusChoice}
                options={operationFilters}
              />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col xl:flex-row xl:items-end gap-3">
              <div className="grid grid-cols-2 gap-3 xl:w-96 xl:shrink-0">
                <Input type="date" label="Desde" value={historyFrom} max={historyTo} onChange={(e) => setHistoryFrom(e.target.value)} />
                <Input type="date" label="Hasta" value={historyTo} min={historyFrom} onChange={(e) => setHistoryTo(e.target.value)} />
              </div>
              <SegmentedControl
                label="Estado del pedido"
                wrap
                value={historyChoice}
                onChange={setHistoryChoice}
                options={historyStatusFilters}
              />
            </div>
            <Input
              aria-label="Buscar pedido"
              placeholder="Número de pedido o nombre del cliente"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              leftAddon={<Icon name="search" size={18} />}
            />
          </div>
        )}
      </PageHeader>

      {activeTab === 'operation' && (
        loading ? loadingList
          : dayOrders.length === 0 ? (
            <EmptyState
              icon="orders"
              title="Sin pedidos"
              description={statusFilter ? 'No hay pedidos con este estado en la fecha elegida.' : isToday ? 'Los pedidos cobrados en el punto de venta aparecen aquí al instante.' : 'No hubo pedidos en la fecha elegida.'}
              action={sellsHere && isToday && !statusFilter ? <Button onClick={() => navigate('/pos')}>Ir al punto de venta</Button> : undefined}
            />
          ) : counter ? (
            <>
              {open.length > 0 && (
                <section aria-label="Por cobrar" className="mb-6">
                  <h2 className="mb-2 flex items-baseline gap-2 text-caption font-semibold uppercase tracking-wide text-muted">
                    Por cobrar <span className="tabular-nums text-soft">{open.length}</span>
                  </h2>
                  <div className={ORDER_GRID}>
                    {open.map((order) => (
                      <OrderCard
                        key={order.id}
                        counter
                        order={order}
                        onStatusChange={handleStatusChange}
                        onPayOrder={setPayingOrder}
                        onEdit={setEditingOrder}
                        onAddItems={setAddingItemsOrder}
                      />
                    ))}
                  </div>
                </section>
              )}
              {closed.length > 0 && (
                <section aria-label={isToday ? 'Ventas de hoy' : 'Ventas del día'}>
                  <h2 className="mb-2 flex items-baseline gap-2 text-caption font-semibold uppercase tracking-wide text-muted">
                    {isToday ? 'Ventas de hoy' : 'Ventas del día'} <span className="tabular-nums text-soft">{closedTotal}</span>
                  </h2>
                  <Paged pager={closedPager}>
                    <div className={ORDER_GRID}>
                      {closed.map((order) => (
                        <OrderClosedCard key={order.id} counter order={order} onEdit={setEditingOrder} onStatusChange={handleStatusChange} />
                      ))}
                    </div>
                  </Paged>
                </section>
              )}
            </>
          ) : (
            <>
              {open.length > 0 && (
                <div className={ORDER_GRID}>
                  {open.map((order) => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      onStatusChange={handleStatusChange}
                      onPayOrder={setPayingOrder}
                      onEdit={setEditingOrder}
                      onAddItems={setAddingItemsOrder}
                    />
                  ))}
                </div>
              )}
              {closed.length > 0 && (
                <section className={open.length > 0 ? 'mt-6' : ''} aria-label="Pedidos terminados">
                  <h2 className="mb-2 text-caption font-semibold uppercase tracking-wide text-muted">Terminados</h2>
                  {/* Misma grilla que los abiertos: mismas columnas y mismo ancho. */}
                  <Paged pager={closedPager}>
                    <div className={ORDER_GRID}>
                      {closed.map((order) => (
                        <OrderClosedCard key={order.id} order={order} onEdit={setEditingOrder} onStatusChange={handleStatusChange} />
                      ))}
                    </div>
                  </Paged>
                </section>
              )}
            </>
          )
      )}

      {activeTab === 'history' && (
        historyLoading ? loadingList
          : historyOrders.length === 0 ? (
            <EmptyState
              icon="search"
              title="Sin resultados"
              description={debouncedQ ? `No hay pedidos que coincidan con "${debouncedQ}".` : 'Prueba con otro rango de fechas o de estado.'}
            />
          ) : (
            <Paged pager={historyPager} unit={['pedido', 'pedidos']}>
              <OrderHistoryTable
                orders={historyOrders}
                onPayOrder={setPayingOrder}
                onEdit={setEditingOrder}
                onStatusChange={handleStatusChange}
              />
            </Paged>
          )
      )}

      {/* ── Shared modals ────────────────────────────────────────────────────── */}
      {payingOrder && (
        <PayOrderModal
          isOpen
          order={payingOrder}
          onClose={() => setPayingOrder(null)}
          onPaid={handlePaid}
          allowCortesia={allowCortesia}
        />
      )}

      {paidOrder && (
        <OrderSuccessModal
          isOpen
          order={paidOrder}
          title="Cobro registrado"
          onClose={() => setPaidOrder(null)}
        />
      )}

      {editingOrder && (
        <EditOrderModal
          order={editingOrder}
          onClose={() => setEditingOrder(null)}
          onSaved={handleEditSaved}
        />
      )}

      {addingItemsOrder && (
        <AddItemsToOrderModal
          isOpen
          order={addingItemsOrder}
          onClose={() => setAddingItemsOrder(null)}
          onUpdated={handleItemsAdded}
        />
      )}
    </PageShell>
  );
}
