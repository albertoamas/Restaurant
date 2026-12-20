import { type ButtonHTMLAttributes } from 'react';

/**
 * - primary: la acción principal de la pantalla o del modal (una por vista). Bermellón de la marca.
 * - secondary: acciones secundarias y "Cancelar".
 * - ghost: acciones terciarias sin peso visual (en barras, listas, cabeceras).
 * - danger: acciones destructivas (eliminar, anular). Con borde: no compite con la principal.
 * - success: el dinero que entra y lo que sale bien (Cobrar, marcar entregado). Verde.
 * - warning: dejar algo pendiente (Cobrar después). Ámbar suave, el del sello "Sin cobrar".
 * - warning-solid: la acción de un pedido pendiente (Preparar). Ámbar lleno con letra oscura.
 * - info: la acción de un pedido en preparación (Entregar). Azul, el color de esa fase.
 * - ink: avanzar un proceso neutro. Tinta.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'warning' | 'warning-solid' | 'info' | 'ink';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** sm 36 px (barras y tablas), md 44 px (táctil, por defecto), lg 48 px, xl 56 px (cobrar). */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Letra condensada en mayúsculas, como el logotipo: solo el botón de cobro. */
  emphasis?: boolean;
  fullWidth?: boolean;
  loading?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary:   'bg-primary-600 text-on-primary border border-primary-600 hover:bg-primary-700 hover:border-primary-700 shadow-raised',
  secondary: 'bg-surface-card text-main border border-line hover:bg-surface-2 hover:border-line-strong',
  ghost:     'bg-transparent text-soft border border-transparent hover:bg-surface-2 hover:text-main',
  danger:    'bg-transparent text-danger-text border border-danger hover:bg-danger-soft',
  success:   'bg-success-solid text-white border border-success-solid hover:bg-success-solid-hover hover:border-success-solid-hover shadow-raised',
  warning:   'bg-warning-soft text-warning-text border border-warning-line hover:border-warning',
  'warning-solid': 'bg-warning text-on-warning border border-warning hover:brightness-95 shadow-raised',
  info:      'bg-info-solid text-white border border-info-solid hover:bg-info-solid-hover hover:border-info-solid-hover shadow-raised',
  ink:       'bg-ink text-on-ink border border-ink hover:bg-ink-hover hover:border-ink-hover shadow-raised',
};

const sizes = {
  sm: 'min-h-9 px-3 text-label gap-1.5',
  md: 'min-h-11 px-4 text-body gap-2',
  lg: 'min-h-12 px-5 text-body gap-2',
  xl: 'min-h-14 px-6 text-heading gap-2.5',
};

/**
 * Clases de un botón del kit, para enlaces que deben verse como botón (`<Link>`, `<a>`).
 * Un `<button>` que solo navega no se anuncia como enlace ni se abre en otra pestaña.
 */
export function buttonClasses({ variant = 'primary', size = 'md', fullWidth = false, emphasis = false, className = '' }: {
  variant?: ButtonVariant; size?: keyof typeof sizes; fullWidth?: boolean; emphasis?: boolean; className?: string;
} = {}): string {
  return [
    'inline-flex items-center justify-center rounded-control font-semibold',
    'transition-[background-color,border-color,color,box-shadow] duration-150 active:brightness-95',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page',
    // Deshabilitado: neutro para todas las variantes. Un color de marca "apagado" se
    // confunde con un botón activo (el "Cobrar" verde pálido).
    'disabled:cursor-not-allowed disabled:shadow-none disabled:active:brightness-100',
    'disabled:bg-surface-3 disabled:border-line disabled:text-muted',
    variants[variant],
    sizes[size],
    emphasis ? 'font-display font-extrabold uppercase tracking-[0.02em] text-cta' : '',
    fullWidth ? 'w-full' : '',
    className,
  ].join(' ');
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  emphasis = false,
  loading = false,
  disabled,
  children,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonClasses({ variant, size, fullWidth, emphasis, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
