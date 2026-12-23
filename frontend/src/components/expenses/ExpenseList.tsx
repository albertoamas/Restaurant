import type { ExpenseDto } from '@pos/shared';
import { bs } from '../../utils/money';
import { formatBoliviaTime, formatWeekdayDay } from '../../utils/date';
import { toBoliviaDateString } from '../../utils/timezone';
import { expenseCategoryLabel } from '../../utils/expense-labels';
import { useAuth } from '../../context/auth.context';
import { useBranchNames } from '../../hooks/useBranches';
import { expenseTitle, itemBreakdown, sentences } from './expense-text';

interface ExpenseListProps {
  expenses: ExpenseDto[];
  /** Tocar un gasto abre su detalle, con editar y anular. */
  onOpen: (expense: ExpenseDto) => void;
  /**
   * Total de cada día del período completo (del resumen): el total del día vale aunque la lista
   * tenga solo una parte de sus movimientos. Con filtros no sirve (mezcla categorías): sin él, el
   * total del día es la suma de lo que está en la página.
   */
  byDay?: Record<string, number>;
  /**
   * Hay páginas antes o después: el primer o el último día puede estar partido entre dos. Sin
   * `byDay` su suma sería parcial, así que no se muestra.
   */
  cutStart?: boolean;
  cutEnd?: boolean;
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "20 dic" para la columna de la fecha. */
const dayMonth = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

function Row({ expense, onOpen }: { expense: ExpenseDto; onOpen: () => void }) {
  const { currentBranchId } = useAuth();
  const { branchName } = useBranchNames();
  // Solo en la vista consolidada: con una sucursal fija la etiqueta es ruido.
  const branch = currentBranchId === null ? branchName(expense.branchId) : null;
  const items = expense.items;
  const detail = sentences([
    expenseCategoryLabel(expense),
    branch,
    ...items.map((i) => {
      const b = itemBreakdown(i);
      return b && items.length > 1 ? `${i.name}: ${b}` : b;
    }),
    expense.supplierName,
  ]);

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        title={formatBoliviaTime(expense.expenseDate)}
        className="-mx-2 flex w-[calc(100%+1rem)] items-start justify-between gap-3 rounded-control px-2 py-1.5 text-left transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:bg-surface-2"
      >
        <span className="min-w-0">
          <span className="block truncate text-body font-semibold text-main">{expenseTitle(expense)}</span>
          <span className="block truncate text-caption text-soft">{detail}</span>
        </span>
        <span className="shrink-0 text-body font-bold text-main tabular-nums">{bs(expense.amount)}</span>
      </button>
    </li>
  );
}

/**
 * Movimientos por día: la fecha una sola vez a la izquierda y el total del día solo cuando hay
 * más de un gasto (con uno, repetiría el monto de la fila).
 */
export function ExpenseList({ expenses, onOpen, byDay, cutStart = false, cutEnd = false }: ExpenseListProps) {
  const groups: { day: string; items: ExpenseDto[] }[] = [];
  for (const e of expenses) {
    const day = toBoliviaDateString(new Date(e.expenseDate));
    const last = groups[groups.length - 1];
    if (last?.day === day) last.items.push(e);
    else groups.push({ day, items: [e] });
  }

  return (
    <div>
      {groups.map((g, i) => {
        const weekday = formatWeekdayDay(g.day).split(' ')[0];
        const partial = !byDay && ((cutStart && i === 0) || (cutEnd && i === groups.length - 1));
        const total = byDay?.[g.day] ?? g.items.reduce((n, e) => n + e.amount, 0);
        return (
          <section
            key={g.day}
            aria-label={formatWeekdayDay(g.day)}
            className="grid gap-1 border-t border-line px-4 py-3 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-4 sm:px-5"
          >
            <h3 className="flex items-baseline gap-2 sm:block">
              <span className="font-display text-title font-extrabold uppercase leading-none text-main sm:block">{dayMonth(g.day)}</span>
              <span className="text-caption text-soft">{weekday}</span>
            </h3>
            <div>
              <ul>
                {g.items.map((e) => <Row key={e.id} expense={e} onOpen={() => onOpen(e)} />)}
              </ul>
              {!partial && (g.items.length > 1 || (byDay?.[g.day] !== undefined && byDay[g.day] !== g.items[0].amount)) && (
                <p className="mt-1 flex justify-end gap-2 border-t border-dashed border-line pt-1.5 text-caption text-soft">
                  Total del día <span className="font-semibold text-main tabular-nums">{bs(total)}</span>
                </p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
