import type { ReactNode } from 'react';

const TONES = {
  success: 'border-success text-success-text',
  warning: 'border-warning text-warning-text',
  danger:  'border-danger text-danger-text',
} as const;

/**
 * Sello de goma, como el de un ticket: "Cobrado", "Por cobrar", "Cuadra". Un resultado que se
 * lee de un vistazo. Condensado, en mayúsculas y apenas torcido.
 */
export function Stamp({ tone = 'success', size = 'md', children }: {
  tone?: keyof typeof TONES;
  size?: 'md' | 'lg';
  children: ReactNode;
}) {
  return (
    <span
      className={[
        'inline-block -rotate-3 rounded-md font-display font-extrabold uppercase leading-none',
        size === 'lg' ? 'border-[3px] px-3.5 pt-1.5 pb-1 text-[30px]' : 'border-[2.5px] px-2.5 pt-1 pb-0.5 text-heading',
        TONES[tone],
      ].join(' ')}
    >
      {children}
    </span>
  );
}
