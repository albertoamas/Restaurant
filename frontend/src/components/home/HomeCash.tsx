import { Badge } from '../ui/Badge';
import { cashResult } from '../cash/cash-result';
import type { BranchCash } from '../../hooks/useHomeSummary';
import { formatBoliviaDayMonth, formatBoliviaTime, today } from '../../utils/date';
import { bs } from '../../utils/money';
import { toBoliviaDateString } from '../../utils/timezone';

/** "a las 08:05" si fue hoy; si no, "el 21 de diciembre a las 08:05". */
function when(iso: string): string {
  const time = `a las ${formatBoliviaTime(iso)}`;
  return toBoliviaDateString(new Date(iso)) === today() ? time : `el ${formatBoliviaDayMonth(iso)} ${time}`;
}

function status({ loading, failed, open, lastClosing }: BranchCash): string {
  if (loading) return 'Cargando';
  if (failed) return 'No se pudo consultar';
  if (open) return `Abierta ${when(open.openedAt)}`;
  if (lastClosing?.closedAt) return `Cerrada ${when(lastClosing.closedAt)}`;
  return 'Todavía no tiene turnos';
}

/** Una fila por sucursal: el efectivo que debería haber o, si está cerrada, cómo salió el cierre. */
export function HomeCash({ rows }: { rows: BranchCash[] }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((row) => {
        const { open, lastClosing } = row;
        const result = !open && lastClosing?.difference != null ? cashResult(lastClosing.difference) : null;
        return (
          <li key={row.branch.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              {/* Con una sola sucursal el nombre sobra. */}
              {rows.length > 1 && <p className="truncate text-body font-semibold text-main">{row.branch.name}</p>}
              <p className="text-label text-soft">{status(row)}</p>
            </div>
            {open && (
              <div className="shrink-0 text-right">
                <p className="text-body font-bold text-main tabular-nums">{bs(open.openingAmount + (open.cashSales ?? 0))}</p>
                <p className="text-caption text-muted">Efectivo esperado</p>
              </div>
            )}
            {result && <Badge variant={result.tone}>{result.label}</Badge>}
          </li>
        );
      })}
    </ul>
  );
}
