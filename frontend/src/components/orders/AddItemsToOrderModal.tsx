import { useState, useEffect, useMemo } from 'react';
import { PaymentMethod, UserRole } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import { Modal } from '../ui/Modal';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Badge } from '../ui/Badge';
import { CategoryTabs } from '../pos/CategoryTabs';
import { CompactProductGrid } from '../pos/CompactProductGrid';
import { PAYMENT_METHODS } from '../pos/PaymentMethodSection';
import { OrderStatusBadge } from './OrderStatusBadge';
import { ordersApi } from '../../api/orders.api';
import { handleApiError } from '../../utils/api-error';
import { useActiveProducts } from '../../hooks/useProducts';
import { useCategories } from '../../hooks/useCategories';
import { useAuth } from '../../context/auth.context';
import { useSettingsStore } from '../../store/settings.store';
import { Notice } from '../ui/Notice';
import { bs } from '../../utils/money';
import { orderTypeLabels } from '../../utils/order';

/* --- Types ---------------------------------------------------------------- */

interface CartEntry {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  order: OrderDto;
  onUpdated: (order: OrderDto) => void;
}

/* --- Component ------------------------------------------------------------ */

export function AddItemsToOrderModal({ isOpen, onClose, order, onUpdated }: Props) {
  const { user } = useAuth();
  const allowCortesia = user?.role === UserRole.OWNER;
  const { showProductImages } = useSettingsStore();

  const { categories } = useCategories();
  const { products }   = useActiveProducts();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [search, setSearch]                     = useState('');
  const [cart, setCart]                         = useState<CartEntry[]>([]);
  const [selectedMethod, setSelectedMethod]     = useState<PaymentMethod | null>(null);
  const [loading, setLoading]                   = useState(false);
  const [mobileStep, setMobileStep]             = useState<'pick' | 'review'>('pick');

  // Reset when modal opens
  useEffect(() => {
    if (isOpen) {
      setCart([]);
      setSelectedCategory(null);
      setSearch('');
      setMobileStep('pick');
      setSelectedMethod(null);
    }
  }, [isOpen]);

  const filteredProducts = products.filter((p) => {
    const matchCat    = selectedCategory ? p.categoryId === selectedCategory : true;
    const matchSearch = search.trim()
      ? p.name.toLowerCase().includes(search.trim().toLowerCase())
      : true;
    return matchCat && matchSearch;
  });

  const addToCart = (product: { id: string; name: string; price: number }) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [...prev, { productId: product.id, name: product.name, price: product.price, quantity: 1 }];
    });
  };

  const incrementCart = (productId: string) => {
    setCart((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i)),
    );
  };

  const decrementCart = (productId: string) => {
    setCart((prev) => {
      const item = prev.find((i) => i.productId === productId);
      if (item && item.quantity <= 1) return prev.filter((i) => i.productId !== productId);
      return prev.map((i) => (i.productId === productId ? { ...i, quantity: i.quantity - 1 } : i));
    });
  };

  const cartTotal     = Math.round(cart.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100;
  const newOrderTotal = Math.round((order.total + cartTotal) * 100) / 100;
  const cartEmpty     = cart.length === 0;

  const needsPayment = order.isPaid;
  const canConfirm   = !cartEmpty && (!needsPayment || selectedMethod !== null) && !loading;

  const availableMethods = PAYMENT_METHODS.filter((m) => !m.cortesiaOnly || allowCortesia);
  const quantities = useMemo(() => Object.fromEntries(cart.map((i) => [i.productId, i.quantity])), [cart]);

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setLoading(true);
    try {
      const updated = await ordersApi.addItems(order.id, {
        items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        ...(needsPayment && selectedMethod
          ? { payment: { method: selectedMethod, amount: cartTotal } }
          : {}),
      });
      onUpdated(updated);
      onClose();
    } catch (err) {
      handleApiError(err, 'Error al añadir productos');
    } finally {
      setLoading(false);
    }
  };

  const units = cart.reduce((n, i) => n + i.quantity, 0);

  // Lo que falta para poder confirmar va como ayuda bajo el botón, no en el botón.
  const missing = cartEmpty ? 'Elige al menos un producto' : needsPayment && !selectedMethod ? 'Elige cómo se cobra' : null;
  const ctaLabel = loading ? 'Añadiendo' : needsPayment && !cartEmpty ? `Añadir y cobrar ${bs(cartTotal)}` : 'Añadir al pedido';

  // En celular no caben las dos columnas: primero se elige y después se revisa.
  const reviewing = mobileStep === 'review';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Añadir al pedido #${order.orderNumber}`}
      titleAside={
        <>
          <span className="max-sm:hidden"><Badge>{orderTypeLabels[order.type]}</Badge></span>
          {order.isPaid ? <Badge variant="success">Cobrado</Badge> : <Badge variant="warning">Sin cobrar</Badge>}
        </>
      }
      size="4xl"
      fill
    >
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_23rem]">

        {/* Catálogo: llena la altura de la ventana y se desplaza solo. */}
        <div className={`flex min-h-0 min-w-0 flex-col ${reviewing ? 'max-lg:hidden' : ''}`}>
          <div className="flex shrink-0 flex-col gap-3 px-4 pt-4 pb-3 sm:px-6">
            <Input
              aria-label="Buscar producto"
              placeholder="Buscar producto"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftAddon={<Icon name="search" size={18} />}
              rightAddon={search ? (
                <button type="button" onClick={() => setSearch('')} aria-label="Limpiar búsqueda" className="p-1 text-muted hover:text-main">
                  <Icon name="x" size={16} />
                </button>
              ) : undefined}
            />
            <CategoryTabs
              categories={categories}
              selected={selectedCategory}
              onSelect={(c) => { setSelectedCategory(c); setSearch(''); }}
              surface="card"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-4 sm:px-6">
            <CompactProductGrid
              products={filteredProducts}
              onSelect={addToCart}
              showImages={showProductImages}
              categories={categories}
              quantities={quantities}
            />
          </div>
          <div className="shrink-0 border-t border-line px-4 py-3 lg:hidden">
            <Button size="lg" fullWidth onClick={() => setMobileStep('review')} disabled={cartEmpty}>
              {cartEmpty ? 'Elige productos' : `Revisar ${units} ${units === 1 ? 'producto' : 'productos'}: ${bs(cartTotal)}`}
            </Button>
          </div>
        </div>

        {/* La comanda del pedido: lo que ya tiene, lo que se suma, el total y el cobro. */}
        <div className={`flex min-h-0 min-w-0 flex-col bg-surface-page lg:border-l lg:border-line ${reviewing ? '' : 'max-lg:hidden'}`}>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <Button variant="ghost" size="sm" className="mb-2 lg:hidden" onClick={() => setMobileStep('pick')}>
              <Icon name="chevron-left" size={16} />
              Seguir eligiendo
            </Button>

            <section aria-label={`Pedido #${order.orderNumber}`} className="rounded-card border border-line bg-surface-card">
              <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-1">
                <h3 className="font-display text-heading font-extrabold uppercase text-main">Pedido #{order.orderNumber}</h3>
                <OrderStatusBadge status={order.status} />
              </div>

              <p className="px-4 pt-2 text-[11px] font-bold uppercase tracking-wider text-muted">Ya en el pedido</p>
              <ul className="px-4 pt-1 pb-3 text-label text-muted">
                {order.items.map((item) => (
                  <li key={item.id} className="flex gap-2 py-0.5">
                    <span className="w-5 shrink-0 font-semibold tabular-nums">{item.quantity}</span>
                    <span className="min-w-0 flex-1">{item.productName}</span>
                    <span className="tabular-nums">{item.subtotal.toFixed(2)}</span>
                  </li>
                ))}
              </ul>

              <div className="mx-4 border-t border-dashed border-line-strong" />
              <p className="px-4 pt-3 text-[11px] font-bold uppercase tracking-wider text-muted">Se añade</p>
              {cartEmpty ? (
                <p className="px-4 py-5 text-center text-label text-muted">Toca un producto para sumarlo.</p>
              ) : (
                <ul className="divide-y divide-line px-2 pt-1 pb-2">
                  {cart.map((item) => (
                    <li key={item.productId} className="flex items-center gap-2 px-2 py-1.5">
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block text-body font-semibold text-main">{item.name}</span>
                        <span className="block text-[12px] text-muted">{bs(item.price)} c/u</span>
                      </span>
                      <span className="flex h-9 shrink-0 items-center rounded-control border border-line">
                        <button
                          type="button"
                          onClick={() => decrementCart(item.productId)}
                          aria-label={item.quantity === 1 ? `Quitar ${item.name}` : `Uno menos de ${item.name}`}
                          className={`flex h-full w-9 items-center justify-center rounded-l-control hover:bg-surface-2 ${item.quantity === 1 ? 'text-danger-text' : 'text-soft'}`}
                        >
                          <Icon name={item.quantity === 1 ? 'trash' : 'minus'} size={16} />
                        </button>
                        <span className="min-w-6 text-center text-body font-semibold tabular-nums text-main">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => incrementCart(item.productId)}
                          aria-label={`Uno más de ${item.name}`}
                          className="flex h-full w-9 items-center justify-center rounded-r-control text-soft hover:bg-surface-2"
                        >
                          <Icon name="plus" size={16} />
                        </button>
                      </span>
                      <span className="w-16 shrink-0 text-right text-body font-semibold tabular-nums text-main">{(item.price * item.quantity).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              )}

              <dl className="border-t border-line px-4 pt-2.5 pb-3 text-label text-soft">
                {!cartEmpty && (
                  <>
                    <div className="flex justify-between py-0.5"><dt>{order.isPaid ? 'Ya cobrado' : 'Total actual'}</dt><dd className="tabular-nums">{bs(order.total)}</dd></div>
                    <div className="flex justify-between py-0.5"><dt>Se añade</dt><dd className="tabular-nums">{bs(cartTotal)}</dd></div>
                  </>
                )}
                <div className={`flex items-baseline justify-between font-display text-heading font-extrabold text-main ${cartEmpty ? '' : 'mt-1.5 border-t border-dashed border-line-strong pt-2'}`}>
                  <dt>{cartEmpty ? 'Total' : 'Nuevo total'}</dt>
                  <dd className="tabular-nums">{bs(newOrderTotal)}</dd>
                </div>
              </dl>
            </section>

            {/* Pedido ya cobrado: la diferencia se cobra ahora. */}
            {needsPayment && !cartEmpty && (
              <div className="mt-4">
                <p id="add-items-method" className="mb-2 text-body font-semibold text-main">¿Cómo se cobran los {bs(cartTotal)}?</p>
                <div role="radiogroup" aria-labelledby="add-items-method" className={`grid gap-1.5 rounded-card border border-line bg-surface-2 p-1 ${availableMethods.length === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  {availableMethods.map((m) => {
                    const active = selectedMethod === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSelectedMethod(m.value)}
                        className={[
                          'flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-control px-2 text-label font-semibold transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60',
                          active ? 'bg-surface-card text-main shadow-raised ring-2 ring-success' : 'text-soft hover:text-main',
                        ].join(' ')}
                      >
                        <span className="truncate">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!needsPayment && (
              <div className="mt-3"><Notice>Está sin cobrar: lo que añadas se cobra junto al final.</Notice></div>
            )}
          </div>

          <div className="shrink-0 border-t border-line bg-surface-card px-4 py-3">
            <Button
              id="add-items-confirm-btn"
              size="lg"
              fullWidth
              variant={needsPayment ? 'success' : 'primary'}
              onClick={handleConfirm}
              disabled={!canConfirm}
              loading={loading}
            >
              {ctaLabel}
            </Button>
            {missing && <p className="mt-1.5 text-center text-label text-muted">{missing}</p>}
          </div>
        </div>
      </div>
    </Modal>
  );
}
