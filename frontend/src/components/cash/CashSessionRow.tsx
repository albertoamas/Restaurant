import type { CashSessionDto } from '@pos/shared';
import { cashResult, type CashResultTone } from './cash-result';
import { cashDay, cashSpan } from './cash-dates';

/** Resultado como texto de color, sin etiqueta: cuadra en verde, sobró en ámbar, faltó en rojo. */
export const RESULT_TEXT: Record<CashResultTone, string> = {
  success: 'text-green-700 dark:text-green-400',
  warning: 'text-amber-700 dark:text-amber-300',
  error:   'text-red-700 dark:text-red-400',
};

/** Un cierre en una línea: día, horario y resultado. Al tocarlo se abre el detalle. */
export function CashSessionRow({ session: s, onSelect }: { session: CashSessionDto; onSelect: (s: CashSessionDto) => void }) {
  const result = s.difference === null ? null : cashResult(s.difference);

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(s)}
        className="w-full flex items-baseline gap-3 min-h-12 py-2.5 px-2 -mx-2 rounded-control text-left hover:bg-surface-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60"
      >
        <span className="w-14 shrink-0 text-body font-semibold text-main">{cashDay(s.openedAt)}</span>
        <span className="flex-1 min-w-0 truncate text-label text-muted tabular-nums">{cashSpan(s)}</span>
        <span className={`shrink-0 text-label font-semibold tabular-nums ${result ? RESULT_TEXT[result.tone] : 'text-muted'}`}>
          {result?.label ?? '-'}
        </span>
      </button>
    </li>
  );
}
