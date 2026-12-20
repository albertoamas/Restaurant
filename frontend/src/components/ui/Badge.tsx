import { type ReactNode } from 'react';
import { TONE, type Tone } from './tone';

/** Nombres de variante del kit (se mantienen) y su tono en el mapa único de `tone.ts`. */
const VARIANT_TONE = {
  success: 'success',
  warning: 'warning',
  error:   'danger',
  info:    'brand',
  ink:     'ink',
  neutral: 'neutral',
} satisfies Record<string, Tone>;

interface BadgeProps {
  variant?: keyof typeof VARIANT_TONE;
  children: ReactNode;
  dot?: boolean;
}

export function Badge({ variant = 'neutral', children, dot = false }: BadgeProps) {
  const tone = TONE[VARIANT_TONE[variant]];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-caption font-semibold whitespace-nowrap ${tone.badge}`}>
      {dot && (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${tone.dot}`} />
      )}
      {children}
    </span>
  );
}
