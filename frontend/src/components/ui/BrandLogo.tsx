import type { ReactNode } from 'react';

/**
 * Logotipo de YankoPOS (manual de marca): YANKO en letra condensada y el producto en una
 * etiqueta bermellón. Pantallas públicas: landing, login, legales y admin.
 * `size="lg"` en el login; `subtitle` debajo; `suffix` al lado (ej.: "Administración").
 */
export function BrandLogo({ size = 'md', subtitle, suffix }: {
  size?: 'md' | 'lg';
  subtitle?: string;
  suffix?: ReactNode;
}) {
  const lg = size === 'lg';
  return (
    <span className="inline-flex min-w-0 flex-col">
      <span className="inline-flex min-w-0 items-center gap-2.5">
        <Wordmark className={lg ? 'text-[2.5rem]' : 'text-[1.875rem]'} />
        {suffix && <span className="truncate text-body font-semibold text-soft">{suffix}</span>}
      </span>
      {subtitle && <span className="mt-1.5 block text-caption text-muted">{subtitle}</span>}
    </span>
  );
}

/** Dónde va el logotipo: fondo normal, sobre bermellón (etiqueta en tinta) o en un ticket impreso (una tinta). */
export type WordmarkTone = 'default' | 'on-brand' | 'ticket';

const TONES: Record<WordmarkTone, { word: string; tag: string }> = {
  default:    { word: 'text-main',       tag: 'bg-primary-500 text-white' },
  'on-brand': { word: 'text-white',      tag: 'bg-paper-ink text-white' },
  ticket:     { word: 'text-paper-ink',  tag: 'border-[0.07em] border-paper-ink text-paper-ink' },
};

/** Solo las letras del logotipo. El tamaño se da con `text-*` en `className`. */
export function Wordmark({ tone = 'default', className = '' }: { tone?: WordmarkTone; className?: string }) {
  const c = TONES[tone];
  return (
    <span
      role="img"
      aria-label="YankoPOS"
      className={`inline-flex shrink-0 items-center gap-[0.16em] font-display font-extrabold leading-[0.86] ${c.word} ${className}`}
    >
      <span aria-hidden="true">YANKO</span>
      <span
        aria-hidden="true"
        className={`rounded-[0.07em] px-[0.26em] pt-[0.16em] pb-[0.1em] text-[0.44em] leading-none tracking-[0.05em] ${c.tag}`}
      >
        POS
      </span>
    </span>
  );
}
