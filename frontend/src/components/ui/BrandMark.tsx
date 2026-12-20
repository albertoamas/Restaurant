/**
 * Ícono de la marca: la Y de YankoPOS sobre bermellón. Es el mismo dibujo de `public/favicon.svg`
 * (trazado, no texto: no depende de que cargue la letra).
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
      <path d="M7.6 6h4.9l3.5 7.6L19.5 6h4.9l-6.1 12v8h-4.6v-8z" fill="#fff" />
    </svg>
  );
}
