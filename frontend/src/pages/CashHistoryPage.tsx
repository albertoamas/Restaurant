import { useState } from 'react';
import type { CashSessionDto } from '@pos/shared';
import { useAuth } from '../context/auth.context';
import { useBranchNames } from '../hooks/useBranches';
import { CLOSINGS_PAGE, useCashClosings } from '../hooks/useCashSession';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { PageShell } from '../components/ui/PageShell';
import { Skeleton } from '../components/ui/Skeleton';
import { PickBranch } from '../components/branch/PickBranch';
import { CashSessionRow, RESULT_TEXT } from '../components/cash/CashSessionRow';
import { ClosingDetailModal } from '../components/cash/ClosingDetailModal';
import { cashResult } from '../components/cash/cash-result';
import { cashDay, cashMonth, cashMonthKey, cashSpan } from '../components/cash/cash-dates';
import { bs } from '../utils/money';

const money = (n: number | null) => (n === null ? '-' : bs(n));

function groupByMonth(closings: CashSessionDto[]) {
  const months: { key: string; label: string; items: CashSessionDto[] }[] = [];
  for (const s of closings) {
    const key = cashMonthKey(s.openedAt);
    const last = months[months.length - 1];
    if (last?.key === key) last.items.push(s);
    else months.push({ key, label: cashMonth(s.openedAt), items: [s] });
  }
  return months;
}

/** Tabla de un mes (escritorio): cada fila abre el detalle. */
function MonthTable({ items, onSelect }: { items: CashSessionDto[]; onSelect: (s: CashSessionDto) => void }) {
  return (
    <table className="w-full text-body">
      <thead>
        <tr className="border-b border-line text-left text-label text-muted">
          <th scope="col" className="px-2 pb-2 font-medium">Fecha</th>
          <th scope="col" className="px-2 pb-2 font-medium">Horario</th>
          <th scope="col" className="px-2 pb-2 font-medium">Cerró</th>
          <th scope="col" className="px-2 pb-2 font-medium text-right">Esperado</th>
          <th scope="col" className="px-2 pb-2 font-medium text-right">Contado</th>
          <th scope="col" className="px-2 pb-2 font-medium text-right">Resultado</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {items.map((s) => {
          const result = s.difference === null ? null : cashResult(s.difference);
          return (
            <tr
              key={s.id}
              tabIndex={0}
              onClick={() => onSelect(s)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(s); } }}
              className="cursor-pointer hover:bg-surface-2 transition-colors focus-visible:outline-none focus-visible:bg-surface-2"
            >
              <td className="px-2 py-2.5 font-semibold text-main whitespace-nowrap">{cashDay(s.openedAt)}</td>
              <td className="px-2 py-2.5 text-soft tabular-nums whitespace-nowrap">{cashSpan(s)}</td>
              <td className="px-2 py-2.5 text-soft">{s.closedByName ?? '-'}</td>
              <td className="px-2 py-2.5 text-right text-soft tabular-nums whitespace-nowrap">{money(s.expectedAmount)}</td>
              <td className="px-2 py-2.5 text-right text-main tabular-nums whitespace-nowrap">{money(s.closingAmount)}</td>
              <td className={`px-2 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${result ? RESULT_TEXT[result.tone] : 'text-muted'}`}>
                {result?.label ?? '-'}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Todos los cierres de caja de la sucursal, por mes y por páginas. Solo el dueño. */
export function CashHistoryPage() {
  const { currentBranchId } = useAuth();
  const { branchName } = useBranchNames();
  const branchLabel = branchName(currentBranchId);
  const { closings, total, loading, hasMore, loadingMore, loadMore } = useCashClosings(currentBranchId, true);
  const [selected, setSelected] = useState<CashSessionDto | null>(null);

  const header = (
    <PageHeader title="Historial de caja" description={branchLabel ? `Sucursal ${branchLabel}` : undefined} />
  );

  if (!currentBranchId) {
    return <PageShell>{header}<PickBranch description="Cada sucursal tiene su propia caja." /></PageShell>;
  }

  const months = groupByMonth(closings);
  const remaining = Math.min(total - closings.length, CLOSINGS_PAGE);

  return (
    <PageShell>
      {header}

      <Card>
        {loading ? (
          <Skeleton variant="rect" h="240px" />
        ) : closings.length === 0 ? (
          <EmptyState compact icon="cash" title="Todavía no hay cierres" />
        ) : (
          <div className="space-y-6">
            {months.map((m) => (
              <section key={m.key} aria-label={m.label}>
                <h2 className="mb-2 text-body font-semibold text-main">{m.label}</h2>
                <div className="hidden lg:block -mx-2">
                  <MonthTable items={m.items} onSelect={setSelected} />
                </div>
                <ul className="lg:hidden divide-y divide-line">
                  {m.items.map((s) => <CashSessionRow key={s.id} session={s} onSelect={setSelected} />)}
                </ul>
              </section>
            ))}
            {loadingMore && <Skeleton variant="rect" h="96px" />}
            {hasMore && !loadingMore && remaining > 0 && (
              <div className="flex justify-center">
                <Button variant="secondary" onClick={loadMore}>Ver {remaining} más</Button>
              </div>
            )}
          </div>
        )}
      </Card>

      <ClosingDetailModal session={selected} onClose={() => setSelected(null)} />
    </PageShell>
  );
}
