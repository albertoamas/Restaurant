import { useMemo } from 'react';
import type { CategoryDto, ProductDto } from '@pos/shared';
import { EmptyState } from '../ui/EmptyState';
import { buildCategoryBars } from '../../utils/category-tone';
import { bs } from '../../utils/money';

interface Props {
  products: ProductDto[];
  onSelect: (product: ProductDto) => void;
  /** Muestra la foto chica del producto, si tiene (ajuste "mostrar imágenes"). */
  showImages?: boolean;
  categories?: CategoryDto[];
  /** Unidades elegidas, por productId: se muestran en la tarjeta. */
  quantities?: Record<string, number>;
}

/**
 * Catálogo denso para sumar productos a un pedido: nombre y precio con una franja del color de
 * su categoría, para ver muchos a la vez. En Vender se usan las tarjetas grandes (`ProductGrid`).
 */
export function CompactProductGrid({ products, onSelect, showImages = true, categories = [], quantities = {} }: Props) {
  const bars = useMemo(() => buildCategoryBars(categories), [categories]);

  if (products.length === 0) {
    return <EmptyState icon="search" title="Sin productos" description="Prueba con otra categoría o con otra búsqueda." />;
  }

  return (
    <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,9.5rem),1fr))] max-sm:grid-cols-2">
      {products.map((product) => {
        const quantity = quantities[product.id] ?? 0;
        const chosen = quantity > 0;
        return (
          <button
            key={product.id}
            type="button"
            data-testid="product-card"
            onClick={() => onSelect(product)}
            className={[
              'relative flex min-h-19 flex-col justify-between overflow-hidden rounded-card border py-2.5 pl-4 pr-3 text-left',
              'transition-[border-color,background-color,transform] duration-150 active:scale-[0.98]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60',
              chosen ? 'border-primary-500 bg-primary-50 ring-1 ring-inset ring-primary-500' : 'border-line bg-surface-card hover:border-line-strong',
            ].join(' ')}
          >
            <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${bars.get(product.categoryId) ?? 'bg-line-strong'}`} />
            <span className={`text-body font-semibold leading-tight text-main line-clamp-2 ${chosen ? 'pr-7' : ''}`}>{product.name}</span>
            <span className="mt-1 flex items-end justify-between gap-2">
              <span className="font-display text-heading font-extrabold leading-none text-main">{bs(product.price)}</span>
              {showImages && product.imageUrl && (
                <img
                  src={product.imageUrl}
                  alt=""
                  loading="lazy"
                  className="h-9 w-9 shrink-0 rounded-control object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }}
                />
              )}
            </span>
            {chosen && (
              <>
                <span
                  key={quantity}
                  aria-hidden="true"
                  className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-600 px-1.5 text-label font-bold text-on-primary animate-in"
                >
                  {quantity}
                </span>
                <span className="sr-only">, {quantity} elegidos</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
