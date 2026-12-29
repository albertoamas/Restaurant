import { useState } from 'react';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { handleApiError } from '../utils/api-error';
import type { OrderDto, ProductDto } from '@pos/shared';
import { PaymentMethod, OrderType, OrderFlow } from '@pos/shared';
import type { CustomerPayload, PaymentEntry } from '../components/pos/PaymentModal';
import { ordersApi } from '../api/orders.api';
import { toOrderItems, unitsByProduct, useCartStore, type CartItem } from '../store/cart.store';
import { useAuth } from '../context/auth.context';
import { useCashSessionStore } from '../store/cashSession.store';
import { CategoryTabs } from '../components/pos/CategoryTabs';
import { Icon } from '../components/ui/Icon';
import { useOptionPicker } from '../components/pos/useOptionPicker';
import { ProductGrid } from '../components/pos/ProductGrid';
import { OrderPanel, OrderLines, OrderNote, OrderToolbar, OrderTotal, itemsLabel } from '../components/pos/OrderPanel';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PaymentModal } from '../components/pos/PaymentModal';
import { OrderSuccessModal } from '../components/pos/OrderSuccessModal';
import { printKitchenTicket } from '../utils/print';
import { useSettingsStore } from '../store/settings.store';
import { useActiveProducts } from '../hooks/useProducts';
import { useCategories } from '../hooks/useCategories';
import { SellingBranch } from '../components/pos/SellingBranch';
import { useBranches } from '../hooks/useBranches';
import { bs } from '../utils/money';
import { queryKeys } from '../lib/query-keys';

export function PosPage() {
  const queryClient = useQueryClient();
  const { categories } = useCategories();
  const { products } = useActiveProducts();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [lastOrder, setLastOrder] = useState<OrderDto | null>(null);

  const { items, notes, addItem, incrementItem, getTotal, getItemCount, clear } = useCartStore();
  const itemCount = getItemCount();
  // Unidades por producto, para mostrarlas en su tarjeta del catálogo.
  const quantities = unitsByProduct(items);
  const { currentBranchId, user } = useAuth();
  // El dueño sin sucursal elegida: se le pregunta al entrar y cada vez que intenta vender.
  const needsBranch = user?.role === 'OWNER' && !currentBranchId;
  const [askBranch, setAskBranch] = useState(true);
  const { branches } = useBranches();
  const sellingAt = branches.length > 1 ? branches.find((b) => b.id === currentBranchId)?.name : null;
  const { autoPrintKitchen: autoPrintSetting, cashEnabled, showProductImages, orderFlow } = useSettingsStore();
  // Al momento no hay cocina: la comanda no se imprime aunque el equipo lo tenga activado.
  const autoPrintKitchen = autoPrintSetting && orderFlow !== OrderFlow.COUNTER;
  const { isOpen: isCashOpen } = useCashSessionStore();

  const invalidateOrderCaches = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.ordersAll });
    queryClient.invalidateQueries({ queryKey: queryKeys.kitchenOrdersAll });
  };

  const filteredProducts = products.filter((p) => {
    const matchesCategory = selectedCategory ? p.categoryId === selectedCategory : true;
    const matchesSearch = search.trim()
      ? p.name.toLowerCase().includes(search.trim().toLowerCase())
      : true;
    return matchesCategory && matchesSearch;
  });

  const { pick, pickAgain, picker } = useOptionPicker(addItem);
  const handleIncrement = (item: CartItem) =>
    pickAgain(item, products.find((p) => p.id === item.productId), () => incrementItem(item.key));
  const handleProductSelect = (product: ProductDto) => {
    if (needsBranch) { setAskBranch(true); return; }
    pick(product);
  };

  const handleCharge = () => {
    if (needsBranch) { setShowCart(false); setAskBranch(true); return; }
    setShowCart(false);
    setShowPayment(true);
  };

  const handleConfirmPayment = async (payments: PaymentEntry[], customer: CustomerPayload, orderType: OrderType) => {
    const hasCash = payments.some((p) => p.method === PaymentMethod.CASH);
    if (cashEnabled && hasCash && !isCashOpen()) {
      toast.error('No hay caja abierta. Ve a Caja y abre el turno antes de cobrar en efectivo.', { duration: 4000 });
      throw new Error('cash_session_closed');
    }
    try {
      const order = await ordersApi.create({
        branchId: currentBranchId ?? undefined,
        type: orderType,
        payments: payments.map((p) => ({ method: p.method, amount: p.amount })),
        notes: notes.trim() || undefined,
        items: toOrderItems(items),
        ...(customer?.customerId ? { customerId: customer.customerId } : {}),
        ...(customer?.createCustomer ? { createCustomer: customer.createCustomer } : {}),
      });
      invalidateOrderCaches();
      clear();
      setShowPayment(false);
      setShowCart(false);
      setLastOrder(order);
      if (autoPrintKitchen) printKitchenTicket(order);
    } catch (err) {
      handleApiError(err, 'Error al crear pedido');
      throw err; // la ventana de cobro conserva lo elegido para reintentar
    }
  };

  return (
    // Celular y tablet vertical: se desplaza la página, con el buscador fijo arriba. Una zona con su
    // propio desplazamiento dentro de la página hacía dos a la vez y en iPhone se trababa. En
    // escritorio sí hay dos paneles independientes: productos y pedido.
    <div data-page-scroll className="flex lg:h-[calc(100dvh-3.5rem)] lg:overflow-hidden">
      {/* Catálogo */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Barra: buscador y categorías. Sin título ni tarjeta: el espacio es para productos. */}
        <div className="sticky top-0 z-20 bg-surface-page lg:static shrink-0 px-3 sm:px-5 pt-3 sm:pt-4 pb-3 space-y-3 border-b border-line">
          <SellingBranch asking={askBranch} onAsk={() => setAskBranch(true)} onClose={() => setAskBranch(false)} />
          <Input
            aria-label="Buscar producto"
            placeholder="Buscar producto"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftAddon={<Icon name="search" size={18} />}
            rightAddon={search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
                className="w-8 h-8 -mr-1.5 flex items-center justify-center rounded-full text-muted hover:text-main hover:bg-surface-2 transition-colors"
              >
                <Icon name="x" size={16} />
              </button>
            ) : undefined}
          />
          <CategoryTabs
            categories={categories}
            selected={selectedCategory}
            onSelect={(cat) => { setSelectedCategory(cat); setSearch(''); window.scrollTo(0, 0); }}
          />
        </div>

        {/* Con la barra inferior del celular visible, espacio abajo para que no tape productos. */}
        <div className={`flex-1 lg:overflow-y-auto lg:overscroll-contain px-3 sm:px-5 pt-4 ${itemCount > 0 ? 'pb-28 lg:pb-5' : 'pb-5'}`}>
          <ProductGrid
            products={filteredProducts}
            onSelect={handleProductSelect}
            showImages={showProductImages}
            categories={categories}
            quantities={quantities}
          />
        </div>
      </div>

      {/* Pedido: panel lateral en escritorio */}
      <aside aria-label="Pedido" className="hidden lg:block w-[340px] xl:w-[380px] shrink-0 border-l border-line">
        <OrderPanel onCharge={handleCharge} onIncrement={handleIncrement} />
      </aside>

      {/* Celular y tablet vertical: resumen del pedido encima de la navegación. Mismo fondo y sin sombra:
          la sombra caía sobre la navegación y manchaba la unión. */}
      {itemCount > 0 && (
        <div className="lg:hidden fixed bottom-[var(--bottom-nav)] inset-x-0 md:left-20 z-30 border-t border-line bg-surface-sidebar px-4 pt-3 pb-3 md:pb-[calc(0.75rem+var(--home-indicator))]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-caption text-soft">{itemsLabel(itemCount)}</p>
              <p className="text-heading font-extrabold text-main font-display">{bs(getTotal())}</p>
            </div>
            <Button size="lg" onClick={() => setShowCart(true)}>
              <Icon name="cart" size={18} />
              Ver pedido
            </Button>
          </div>
        </div>
      )}

      <Modal
        isOpen={showCart}
        onClose={() => setShowCart(false)}
        title="Pedido"
        variant="drawer"
        footer={<OrderTotal onCharge={handleCharge} />}
      >
        <OrderToolbar />
        <OrderLines onIncrement={handleIncrement} />
        <div className="pt-3 mt-1 border-t border-line">
          <OrderNote />
        </div>
      </Modal>

      <PaymentModal
        isOpen={showPayment}
        onClose={() => setShowPayment(false)}
        total={getTotal()}
        onConfirm={handleConfirmPayment}
        allowCortesia={user?.role === 'OWNER'}
        branchName={sellingAt}
        onDeferPayment={async (customer, orderType) => {
          try {
            const order = await ordersApi.create({
              branchId: currentBranchId ?? undefined,
              type: orderType,
              payments: [],
              notes: notes.trim() || undefined,
              items: toOrderItems(items),
              ...(customer?.customerId ? { customerId: customer.customerId } : {}),
              ...(customer?.createCustomer ? { createCustomer: customer.createCustomer } : {}),
            });
            invalidateOrderCaches();
            clear();
            setShowPayment(false);
            setShowCart(false);
            setLastOrder(order);
            if (autoPrintKitchen) printKitchenTicket(order);
          } catch (err) {
            handleApiError(err, 'Error al crear pedido');
            throw err;
          }
        }}
      />

      {picker}

      {lastOrder && (
        <OrderSuccessModal
          isOpen
          onClose={() => setLastOrder(null)}
          order={lastOrder}
        />
      )}
    </div>
  );
}
