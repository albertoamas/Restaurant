import type { ReactNode } from 'react';
import { buttonClasses, type ButtonVariant } from '../ui/Button';

/** Ancho y márgenes de cada franja de la página de inicio. */
export const LANDING_CONTAINER = 'mx-auto w-full max-w-[1180px] px-4 sm:px-7';

/** Enlace con forma de botón que abre otra pestaña (WhatsApp). */
export function ExternalButton({ href, children, variant = 'primary', size = 'lg', emphasis = false, className = '' }: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: 'md' | 'lg' | 'xl';
  emphasis?: boolean;
  className?: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant, size, emphasis, className })}>
      {children}
    </a>
  );
}
