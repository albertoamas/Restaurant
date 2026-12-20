const SIZES = {
  heading: 'text-title',
  display: 'text-display',
};

/** Número de pedido como en la comanda: grande, condensado, con un "#" chico. */
export function OrderNumber({ value, size = 'heading', className = '' }: {
  value: number | string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span className={`font-display font-extrabold leading-none tabular-nums ${SIZES[size]} ${className}`}>
      <span className="mr-px align-[0.35em] text-[0.55em] text-muted">#</span>
      {value}
    </span>
  );
}
