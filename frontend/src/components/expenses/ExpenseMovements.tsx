import { useMemo, useState } from 'react';
import type { ExpenseDto } from '@pos/shared';
import { useExpenseMovements, useExpenseSummary } from '../../hooks/useExpenses';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Icon } from '../ui/Icon';
import { Input } from '../ui/Input';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Skeleton } from '../ui/Skeleton';
import { share } from '../report';
import { bs } from '../../utils/money';
import { CALENDAR_MAX_DAYS, ExpenseCalendar } from './ExpenseCalendar';
import { ExpenseList } from './ExpenseList';
import { eachDay, formatDayRange, mondayOf, today } from '../../utils/date';
import { getBoliviaDayBounds } from '../../utils/timezone';

type Period = 'today' | 'week' | 'month' | 'custom';
type View = 'list' | 'calendar';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'today',  label: 'Hoy' },
  { value: 'week',   label: 'Esta semana' },
  { value: 'month',  label: 'Este mes' },
  { value: 'custom', label: 'Rango' },
];

function lastDayOfMonth(day: string): string {
  const [y, m] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

/** Días del período en hora de Bolivia (no la del dispositivo). "Este mes" es el mes completo. */
function getRange(period: Period, customFrom: string, customTo: string) {
  const t = today();
  if (period === 'today') return { from: t, to: t };
  if (period === 'week')  return { from: mondayOf(t), to: t };
  if (period === 'month') return { from: `${t.slice(0, 7)}-01`, to: lastDayOfMonth(t) };
  return { from: customFrom, to: customTo };
}

/** Barras por categoría (azul: el color de los gastos). Tocar una filtra la lista. */
function CategoryBars({ categories, total, selected, onSelect }: {
  categories: [string, number][];
  total: number;
  selected: string;
  onSelect: (category: string) => void;
}) {
  const max = categories[0]?.[1] ?? 1;
  return (
    <div role="group" aria-label="Filtrar por categoría" className="grid gap-0.5">
      {categories.map(([cat, amount]) => {
        const active = selected === cat;
        return (
          <button
            key={cat}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(active ? '' : cat)}
            className={`-mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-control px-2 py-1.5 text-left transition-colors sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60 ${
              active ? 'bg-info-soft' : 'hover:bg-surface-2'
            }`}
          >
            <span className="truncate text-body font-semibold text-main">{cat}</span>
            <span className="col-span-2 row-start-2 h-2.5 overflow-hidden rounded-full bg-surface-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
              <span className="block h-full rounded-full bg-chart-2" style={{ width: `${(amount / max) * 100}%` }} />
            </span>
            <span className="text-label font-bold text-main tabular-nums sm:col-start-3">
              {bs(amount)}
              <span className="ml-1.5 font-normal text-muted">{Math.round(share(amount, total))}%</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Revisar los gastos de un período: un resumen (el total y cómo se reparte por categoría, que
 * además filtra), la búsqueda y la lista por día o el calendario.
 */
export function ExpenseMovements({ branchId, onOpen }: { branchId?: string; onOpen: (e: ExpenseDto) => void }) {
  const [period, setPeriod]         = useState<Period>('month');
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo]     = useState(today);
  const [category, setCategory]     = useState('');
  const [search, setSearch]         = useState('');
  const [view, setView]             = useState<View>('list');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const q = useDebouncedValue(search.trim());

  const { from, to } = getRange(period, customFrom, customTo);
  const { start: utcFrom } = getBoliviaDayBounds(from);
  const { end:   utcTo   } = getBoliviaDayBounds(to);
  const { summary, loading: summaryLoading } = useExpenseSummary(utcFrom, utcTo, branchId);

  // Un día elegido en el calendario acota la lista a ese día.
  const listFrom = selectedDay ? getBoliviaDayBounds(selectedDay).start : utcFrom;
  const listTo   = selectedDay ? getBoliviaDayBounds(selectedDay).end   : utcTo;
  const { expenses, total, loading, loadingMore, hasMore, loadMore } =
    useExpenseMovements({ from: listFrom, to: listTo, branchId, category, q });

  const categories = useMemo(
    () => Object.entries(summary.byCategory).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]),
    [summary.byCategory],
  );
  const top = categories[0];
  const dayCount = from && to ? eachDay(from, to).length : 0;
  const filtered = category !== '' || q !== '' || selectedDay !== null;
  const count = summary.transactionCount;

  const changePeriod = (p: Period) => { setPeriod(p); setSelectedDay(null); };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <SegmentedControl label="Período" wrap value={period} onChange={changePeriod} options={PERIODS} />
        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-3 sm:w-80">
            <Input type="date" label="Desde" value={customFrom} max={customTo} onChange={(e) => { setCustomFrom(e.target.value); setSelectedDay(null); }} />
            <Input type="date" label="Hasta" value={customTo} min={customFrom} onChange={(e) => { setCustomTo(e.target.value); setSelectedDay(null); }} />
          </div>
        )}
      </div>

      <section className="overflow-hidden rounded-card border border-line bg-surface-card shadow-raised">
        <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-8">
          <div>
            <p className="text-label text-soft">Gastado {from === to ? `el ${formatDayRange(from, to)}` : formatDayRange(from, to).replace(/^Del/, 'del')}</p>
            {summaryLoading ? (
              <Skeleton variant="rect" h="56px" className="mt-2 max-w-60" />
            ) : (
              <p className="mt-1 font-display text-[3rem] font-extrabold leading-none text-main tabular-nums sm:text-[3.5rem]">{bs(summary.total)}</p>
            )}
            {!summaryLoading && count > 0 && (
              <p className="mt-2 text-body text-soft">
                {count === 1 ? '1 gasto' : `${count} gastos`}.
                {top && categories.length > 1 && ` Lo que más pesó: ${top[0]}, el ${Math.round(share(top[1], summary.total))}%.`}
              </p>
            )}
          </div>
          {categories.length > 0 && (
            <CategoryBars categories={categories} total={summary.total} selected={category} onSelect={setCategory} />
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:px-5">
          <div className="flex-1">
            <Input
              aria-label="Buscar gastos"
              placeholder="Buscar gasto, proveedor o nota"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftAddon={<Icon name="search" size={18} />}
            />
          </div>
          <SegmentedControl
            label="Vista de gastos"
            value={view}
            onChange={setView}
            options={[{ value: 'list', label: 'Por día' }, { value: 'calendar', label: 'Calendario' }]}
          />
        </div>

        {(category || selectedDay) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-2 px-4 py-2 sm:px-5">
            <p className="text-label text-main">
              {sentencesOf(category && `Solo ${category}`, selectedDay && `Solo el ${formatDayRange(selectedDay, selectedDay)}`)}
            </p>
            <Button variant="ghost" size="sm" onClick={() => { setCategory(''); setSelectedDay(null); }}>
              <Icon name="x" size={14} />
              Quitar filtro
            </Button>
          </div>
        )}

        {view === 'calendar' ? (
          dayCount > CALENDAR_MAX_DAYS ? (
            <div className="border-t border-line">
              <EmptyState compact icon="table" title="Período muy largo para el calendario" description="Elige hasta 2 meses para ver el calendario. La lista por día muestra cualquier período." />
            </div>
          ) : (
            <div className="border-t border-line">
              <ExpenseCalendar
                from={from}
                to={to}
                byDay={summary.byDay}
                selectedDay={selectedDay}
                onSelect={(day) => { setSelectedDay(day === selectedDay ? null : day); setView('list'); }}
              />
            </div>
          )
        ) : loading ? (
          <div className="space-y-3 border-t border-line p-4 sm:p-5"><Skeleton variant="card" /><Skeleton variant="card" /></div>
        ) : expenses.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              compact
              icon="receipt"
              title={filtered ? 'Ningún gasto con estos filtros' : 'Sin gastos en este período'}
              description={filtered ? 'Prueba con otra categoría, otra búsqueda o todo el período.' : 'Los gastos se registran en la pestaña Registrar.'}
            />
          </div>
        ) : (
          <>
            <ExpenseList expenses={expenses} onOpen={onOpen} byDay={category || q ? undefined : summary.byDay} />
            {(hasMore || expenses.length > 30) && (
              <div className="flex flex-col items-center gap-2 border-t border-line px-4 py-4">
                <p className="text-label text-soft">Mostrando {expenses.length} de {total}</p>
                {hasMore && (
                  <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
                    Cargar más ({total - expenses.length} restantes)
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/** "Solo Insumos. Solo el 20 de diciembre" sin partes vacías. */
function sentencesOf(...parts: (string | false | null)[]) {
  return parts.filter(Boolean).join('. ');
}
