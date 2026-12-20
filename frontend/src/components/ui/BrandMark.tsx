/**
 * Ícono de la marca: un ticket de comanda con la Y de Yanko, sobre bermellón. Es el mismo dibujo
 * de `public/favicon.svg` (trazado, no texto: no depende de que cargue la letra).
 */
export function BrandMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="32" height="32" rx="7" className="fill-primary-500" />
      <path d="M8 4.5h16v21.3l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6-2 1.6z" fill="#fffdf7" />
      <path d="M10.6 7.6h3.6l1.8 4 1.8-4h3.6l-3.8 6.8v4.3h-3.2v-4.3z" className="fill-primary-500" />
      <path d="M11 21h10" stroke="#c5bba9" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="1.4 1.4" />
    </svg>
  );
}
