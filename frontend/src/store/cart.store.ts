import { create } from 'zustand';
import { OrderType } from '@pos/shared';
import { resetSaleKey } from '../utils/sale-key';

export interface ItemOption {
  id: string;
  name: string;
  extraPrice: number;
}

export interface CartItem {
  /** Una línea por producto y lo elegido en él: dos helados de sabores distintos son dos líneas. */
  key: string;
  productId: string;
  name: string;
  /** Con los extras elegidos. */
  price: number;
  quantity: number;
  /** Lo elegido (sabores), en el orden de su lista. Vacío si el producto no pide nada. */
  options: ItemOption[];
}

type Sellable = { id: string; name: string; price: number };

/** Suma uno a la línea igual, o agrega una línea. */
export function addLine(items: CartItem[], product: Sellable, options: ItemOption[] = []): CartItem[] {
  const key = [product.id, ...options.map((o) => o.id)].join(' ');
  if (items.some((i) => i.key === key)) return changeLine(items, key, 1);
  const price = Math.round(options.reduce((sum, o) => sum + o.extraPrice, product.price) * 100) / 100;
  return [...items, { key, productId: product.id, name: product.name, price, quantity: 1, options }];
}

/** Uno más o uno menos; al llegar a cero la línea se quita. */
export function changeLine(items: CartItem[], key: string, delta: 1 | -1): CartItem[] {
  return items.map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i)).filter((i) => i.quantity > 0);
}

/** Unidades por producto, sumando sus líneas. */
export function unitsByProduct(items: CartItem[]): Record<string, number> {
  const units: Record<string, number> = {};
  for (const i of items) units[i.productId] = (units[i.productId] ?? 0) + i.quantity;
  return units;
}

/** Los ítems como los pide el servidor. */
export const toOrderItems = (items: CartItem[]) => items.map((i) => ({
  productId: i.productId,
  quantity: i.quantity,
  ...(i.options.length > 0 ? { optionIds: i.options.map((o) => o.id) } : {}),
}));

interface CartStore {
  items: CartItem[];
  orderType: OrderType;
  notes: string;
  addItem: (product: Sellable, options?: ItemOption[]) => void;
  incrementItem: (key: string) => void;
  decrementItem: (key: string) => void;
  setOrderType: (type: OrderType) => void;
  setNotes: (notes: string) => void;
  clear: () => void;
  getTotal: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartStore>((set, get) => ({
  items: [],
  orderType: OrderType.DINE_IN,
  notes: '',

  addItem: (product, options) => set((state) => ({ items: addLine(state.items, product, options) })),
  incrementItem: (key) => set((state) => ({ items: changeLine(state.items, key, 1) })),
  decrementItem: (key) => set((state) => ({ items: changeLine(state.items, key, -1) })),

  setOrderType: (type) => set({ orderType: type }),

  setNotes: (notes) => set({ notes }),

  clear: () => set({ items: [], orderType: OrderType.DINE_IN, notes: '' }),

  getTotal: () => get().items.reduce((sum, i) => sum + i.price * i.quantity, 0),

  getItemCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
}));

// Carrito vacío (se cobró o se quitó todo): lo que venga después es otra venta.
useCartStore.subscribe((state) => {
  if (state.items.length === 0) resetSaleKey();
});
