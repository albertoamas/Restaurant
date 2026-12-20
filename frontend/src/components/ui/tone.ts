/**
 * Mapa único de tonos de estado. Toda insignia, punto, texto o borde que indica un estado
 * (pedido, pago, caja, sorteo, plan, conexión) sale de aquí: cambiar un tono acá lo cambia en
 * toda la app. Los colores viven en `styles/index.css` (tokens `success`, `warning`, `danger`,
 * `info`, `primary`, `ink`); este archivo solo decide qué clases usa cada tono.
 *
 * - success: salió bien (pagado, cuadra, activo, entregado).
 * - warning: requiere atención (pendiente, sobró, cerrado, por vencer).
 * - danger:  falló o se anuló (cancelado, faltó, suspendido).
 * - brand:   destacado con el color de la marca (sorteando, plan pagado).
 * - info:    en proceso (pedido en preparación). Azul.
 * - ink:     neutro fuerte.
 * - neutral: sin estado o inactivo.
 */
export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'brand' | 'ink' | 'neutral';

export const TONE: Record<Tone, {
  /** Fondo suave, texto y borde de una insignia. */
  badge: string;
  /** Punto de color (insignias, listas). */
  dot: string;
  /** Texto de resultado sobre la superficie. */
  text: string;
  /** Borde izquierdo de una tarjeta. */
  strip: string;
  /** Relleno de una barra de progreso. */
  bar: string;
}> = {
  success: {
    badge: 'bg-success-soft text-success-text border border-success-line',
    dot: 'bg-success',
    text: 'text-success-text',
    strip: 'border-l-success',
    bar: 'bg-success',
  },
  warning: {
    badge: 'bg-warning-soft text-warning-text border border-warning-line',
    dot: 'bg-warning',
    text: 'text-warning-text',
    strip: 'border-l-warning',
    bar: 'bg-warning',
  },
  danger: {
    badge: 'bg-danger-soft text-danger-text border border-danger-line',
    dot: 'bg-danger',
    text: 'text-danger-text',
    strip: 'border-l-danger',
    bar: 'bg-danger',
  },
  info: {
    badge: 'bg-info-soft text-info-text border border-info-line',
    dot: 'bg-info',
    text: 'text-info-text',
    strip: 'border-l-info',
    bar: 'bg-info',
  },
  brand: {
    badge: 'bg-primary-500/12 text-primary-700 dark:text-primary-400 border border-primary-500/25',
    dot: 'bg-primary-500',
    text: 'text-primary-700 dark:text-primary-400',
    strip: 'border-l-primary-500',
    bar: 'bg-primary-500',
  },
  ink: {
    badge: 'bg-surface-3 text-main border border-line-strong',
    dot: 'bg-ink',
    text: 'text-main',
    strip: 'border-l-ink',
    bar: 'bg-ink',
  },
  neutral: {
    badge: 'bg-surface-2 text-soft border border-line',
    dot: 'bg-muted',
    text: 'text-muted',
    strip: 'border-l-line-strong',
    bar: 'bg-line-strong',
  },
};
