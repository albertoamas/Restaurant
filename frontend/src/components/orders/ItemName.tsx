import type { OrderItemDto } from '@pos/shared';
import { optionsText } from '../../utils/product-options';

/** Nombre de lo pedido y, debajo, lo que se eligió: "Helado doble" y "Chocolate, Frutilla". */
export function ItemName({ item, className = '', optionsClass = 'text-label text-soft' }: {
  item: Pick<OrderItemDto, 'productName' | 'options'>;
  className?: string;
  optionsClass?: string;
}) {
  return (
    <span className={`min-w-0 ${className}`}>
      {item.productName}
      {!!item.options?.length && <span className={`block ${optionsClass}`}>{optionsText(item.options)}</span>}
    </span>
  );
}
