import { beforeEach, describe, expect, it } from 'vitest';
import { useCartStore } from '../store/cart.store';
import { resetSaleKey, saleKeyFor } from './sale-key';

const sale = { items: [{ productId: 'p1', quantity: 2 }], payments: [{ method: 'QR', amount: 80 }] };

describe('saleKeyFor', () => {
  beforeEach(resetSaleKey);

  it('reintentar la misma venta usa la misma clave', () => {
    expect(saleKeyFor(sale)).toBe(saleKeyFor({ ...sale }));
    expect(saleKeyFor(sale)).toMatch(/^[0-9a-f]{32}$/);
  });

  it('cambiar la venta cambia la clave', () => {
    expect(saleKeyFor(sale)).not.toBe(saleKeyFor({ ...sale, notes: 'sin cebolla' }));
  });

  it('dos clientes seguidos con lo mismo son dos ventas', () => {
    const first = saleKeyFor(sale);
    useCartStore.getState().clear();
    expect(saleKeyFor(sale)).not.toBe(first);
  });

  it('vaciar el carrito a mano también empieza otra venta', () => {
    const cart = useCartStore.getState();
    cart.addItem({ id: 'p1', name: 'Silpancho', price: 40 });
    const first = saleKeyFor(sale);
    cart.decrementItem('p1');
    expect(saleKeyFor(sale)).not.toBe(first);
  });
});
