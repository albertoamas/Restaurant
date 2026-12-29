import { v4 as uuidv4 } from 'uuid';

export interface OrderItemProps {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  /** Nombres de lo elegido al vender, en el orden de la lista. */
  options?: string[];
}

/** El mismo producto, con lo mismo elegido y al mismo precio: van en una sola línea. */
export function isSameLine(a: OrderItem, b: OrderItem): boolean {
  return a.productId === b.productId && a.unitPrice === b.unitPrice
    && a.options.length === b.options.length && a.options.every((o, i) => o === b.options[i]);
}

export class OrderItem {
  readonly id: string;
  readonly orderId: string;
  readonly productId: string;
  readonly productName: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly subtotal: number;
  readonly options: string[];

  private constructor(props: OrderItemProps) {
    this.id = props.id;
    this.orderId = props.orderId;
    this.productId = props.productId;
    this.productName = props.productName;
    this.quantity = props.quantity;
    this.unitPrice = props.unitPrice;
    this.subtotal = props.subtotal;
    this.options = props.options ?? [];
  }

  static create(props: {
    orderId: string;
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    options?: string[];
  }): OrderItem {
    const subtotal = Math.round(props.quantity * props.unitPrice * 100) / 100;

    return new OrderItem({
      id: uuidv4(),
      orderId: props.orderId,
      productId: props.productId,
      productName: props.productName,
      quantity: props.quantity,
      unitPrice: props.unitPrice,
      subtotal,
      options: props.options,
    });
  }

  static reconstitute(props: OrderItemProps): OrderItem {
    return new OrderItem(props);
  }
}
