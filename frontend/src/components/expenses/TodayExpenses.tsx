import { useState } from 'react';
import type { ExpenseDto } from '@pos/shared';
import { bs } from '../../utils/money';
import { formatBoliviaTime, formatWeekdayDay, today } from '../../utils/date';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import { expenseTitle, itemBreakdown, sentences } from './expense-text';
import { expenseCategoryLabel } from '../../utils/expense-labels';

/**
 * Lo registrado hoy, siempre a la vista mientras se registra: al lado en escritorio y arriba en
 * celular y tablet, donde la lista se abre con "Ver" para no empujar el registro hacia abajo.
 * El recién registrado se resalta un momento (`freshId`).
 */
export function TodayExpenses({ expenses, total, loading, freshId, onOpen }: {
  expenses: ExpenseDto[];
  total: number;
  loading: boolean;
  freshId: string | null;
  onOpen: (expense: ExpenseDto) => void;
}) {
  const [open, setOpen] = useState(false);
  // Recién registrado algo, la lista se muestra también en celular: es la confirmación.
  const showList = open || freshId !== null;
  const count = expenses.length;

  return (
    <aside aria-label="Registrado hoy" className="rounded-card border border-line bg-surface-card px-4 pt-4 pb-2 shadow-raised sm:px-5 lg:sticky lg:top-20">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-label text-soft">Hoy, {formatWeekdayDay(today()).toLowerCase()}</span>
        {count > 0 && (
          <span className="lg:hidden">
            <Button variant="ghost" size="sm" aria-expanded={showList} onClick={() => setOpen(!showList)}>
              {showList ? 'Ocultar' : `Ver ${count}`}
            </Button>
          </span>
        )}
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-display text-display font-extrabold text-main tabular-nums">{bs(total)}</p>
        <span className="text-label text-soft">{count === 1 ? '1 gasto' : `${count} gastos`}</span>
      </div>

      {loading ? (
        <div className="py-3"><Skeleton variant="rect" h="64px" /></div>
      ) : count === 0 ? (
        <p className="border-t border-line py-3 text-label text-soft">Lo que registres hoy aparece aquí.</p>
      ) : (
        <ul className={`mt-2 ${showList ? '' : 'max-lg:hidden'}`}>
          {expenses.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => onOpen(e)}
                className={`-mx-2 flex w-[calc(100%+1rem)] items-start justify-between gap-3 rounded-control border-t border-line px-2 py-2.5 text-left transition-colors duration-700 hover:bg-surface-2 focus-visible:outline-none focus-visible:bg-surface-2 ${
                  e.id === freshId ? 'bg-info-soft' : ''
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-main">{expenseTitle(e)}</span>
                  <span className="block truncate text-caption text-soft">
                    {sentences([formatBoliviaTime(e.expenseDate), e.items.length === 1 ? itemBreakdown(e.items[0]) ?? expenseCategoryLabel(e) : expenseCategoryLabel(e)])}
                  </span>
                </span>
                <span className="shrink-0 text-body font-bold text-main tabular-nums">{bs(e.amount)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
