import type { ReactNode } from 'react';
import { buttonClasses, type ButtonVariant } from '../ui/Button';

/** Ancho y márgenes de cada franja de la página de inicio. */
export const LANDING_CONTAINER = 'mx-auto w-full max-w-[1140px] px-4 sm:px-7';

/** Rótulo sobre un título: condensado, en bermellón. */
export function Kicker({ children, onNight = false }: { children: ReactNode; /** Sobre la franja oscura. */ onNight?: boolean }) {
  const color = onNight ? 'text-primary-400' : 'text-primary-700 dark:text-primary-400';
  return (
    <p className={`font-display text-label font-bold uppercase tracking-[0.06em] ${color}`}>
      {children}
    </p>
  );
}

/** Título de sección: condensado y en mayúsculas, como el logotipo. */
export function SectionTitle({ kicker, title, className = '' }: { kicker: string; title: string; className?: string }) {
  return (
    <div className={className}>
      <Kicker>{kicker}</Kicker>
      <h2 className="mt-2 max-w-[16em] font-display text-[38px] font-extrabold uppercase leading-[0.92] sm:text-[52px]">
        {title}
      </h2>
    </div>
  );
}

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
