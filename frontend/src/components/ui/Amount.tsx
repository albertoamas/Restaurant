import { bs } from '../../utils/money';

const SIZES = {
  heading: 'text-heading',
  title: 'text-title',
  display: 'text-display',
};

/**
 * Monto protagonista en letra condensada (total del pedido, esperado en caja, KPI). Para montos
 * dentro de un texto o una tabla se usa `bs()` directo.
 */
export function Amount({ value, size = 'display', className = '' }: {
  value: number;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span className={`font-display font-extrabold tabular-nums whitespace-nowrap ${SIZES[size]} ${className}`}>
      {bs(value)}
    </span>
  );
}
