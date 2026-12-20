import { useMemo, useState } from 'react';
import { EXPENSE_CATALOG_LIMITS } from '@pos/shared';
import type { ExpenseConceptDto } from '@pos/shared';
import { useExpenseCategories, useExpenseConcepts } from '../../hooks/useExpenses';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Input } from '../ui/Input';
import { Skeleton } from '../ui/Skeleton';
import { SuggestedCatalogModal } from './SuggestedCatalogModal';
import { lastTimeLabel } from './expense-text';

interface ExpensePickerProps {
  /** Tocar un gasto de la lista: se abre el registro con su monto. */
  onPick: (concept: ExpenseConceptDto) => void;
  /** La búsqueda no encontró el gasto: agregarlo a la lista y registrarlo enseguida. */
  onAdd: (name: string) => void;
  /** "Editar la lista": lleva a Mis gastos. */
  onEditList: () => void;
}

/** Cuántos van en "Los que más usas": dos filas de cuatro en escritorio. */
const TOP_COUNT = 8;
const TILES = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4';

/** Tarjeta grande: el gasto y lo que se pagó la última vez (si se registró antes). */
function Tile({ concept, onPick }: { concept: ExpenseConceptDto; onPick: () => void }) {
  const last = lastTimeLabel(concept);
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        className="flex h-full min-h-[92px] w-full flex-col justify-between gap-1.5 rounded-card border border-line bg-surface-card px-3 py-3 text-left transition-colors hover:border-info-line hover:bg-info-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60"
      >
        <span className="line-clamp-2 text-body font-semibold leading-snug text-main">{concept.name}</span>
        <span className="text-caption text-soft">
          {last ? <>Última vez <span className="whitespace-nowrap font-semibold text-info-text">{last}</span></> : concept.categoryName}
        </span>
      </button>
    </li>
  );
}

const pillClass =
  'min-h-10 rounded-full border border-line bg-surface-card px-3.5 text-body font-medium text-main transition-colors hover:border-info-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60';

/**
 * Elegir qué gasto registrar: primero los que más usas (tarjetas con lo de la última vez) y el
 * resto en píldoras por categoría. Buscando, todos los que coinciden en tarjetas. Si la búsqueda no
 * encuentra el gasto, se ofrece agregarlo y registrarlo en un paso.
 */
export function ExpensePicker({ onPick, onAdd, onEditList }: ExpensePickerProps) {
  const { concepts, loading } = useExpenseConcepts();
  const { categories: allCategories, loading: catLoading } = useExpenseCategories();
  const [suggested, setSuggested] = useState(false);
  // Sin categorías no se puede agregar un gasto (el formulario pide una): se ofrece el catálogo sugerido.
  const noCategories = !catLoading && allCategories.length === 0;
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  // Con la lista llena no se ofrece agregar: el servidor lo rechazaría.
  const full = concepts.length >= EXPENSE_CATALOG_LIMITS.concepts;

  const top = useMemo(
    () => concepts
      .filter((c) => c.usageCount > 0)
      .sort((a, b) => b.usageCount - a.usageCount || a.name.localeCompare(b.name, 'es'))
      .slice(0, TOP_COUNT),
    [concepts],
  );

  // El resto, por categoría (sin repetir los de arriba).
  const groups = useMemo(() => {
    const shown = new Set(top.map((c) => c.id));
    const byCategory = new Map<string, ExpenseConceptDto[]>();
    for (const c of concepts) {
      if (shown.has(c.id)) continue;
      byCategory.set(c.categoryName, [...(byCategory.get(c.categoryName) ?? []), c]);
    }
    return [...byCategory.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'es'))
      .map(([name, items]) => ({ name, items: items.sort((a, b) => a.name.localeCompare(b.name, 'es')) }));
  }, [concepts, top]);

  const matches = useMemo(
    () => (q
      ? concepts
          .filter((c) => c.name.toLowerCase().includes(q) || c.categoryName.toLowerCase().includes(q))
          .sort((a, b) => b.usageCount - a.usageCount || a.name.localeCompare(b.name, 'es'))
      : []),
    [concepts, q],
  );

  const empty = q ? matches.length === 0 : concepts.length === 0;

  return (
    <div className="flex flex-col gap-3">
      <Input
        aria-label="Buscar gasto por nombre o categoría"
        placeholder="Buscar gasto"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        leftAddon={<Icon name="search" size={18} />}
      />

      {loading ? (
        <div className={TILES}>
          {Array.from({ length: TOP_COUNT }).map((_, i) => <Skeleton key={i} variant="rect" h="92px" />)}
        </div>
      ) : empty ? (
        <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong px-4 py-6 text-center">
          <p className="text-body font-semibold text-main">
            {concepts.length === 0 ? 'Tu lista de gastos está vacía' : `"${query.trim()}" no está en tu lista`}
          </p>
          <p className="text-label text-soft">
            {noCategories
              ? 'Empieza con el catálogo sugerido o crea tus categorías en Mis gastos.'
              : full
              ? `Tu lista llegó al máximo de ${EXPENSE_CATALOG_LIMITS.concepts} gastos. Quita alguno en Mis gastos para agregar este.`
              : 'Agrégalo y lo registras enseguida.'}
          </p>
          {noCategories && (
            <Button onClick={() => setSuggested(true)}>
              <Icon name="plus" size={18} />
              Ver catálogo sugerido
            </Button>
          )}
          {!noCategories && !full && (
            <Button onClick={() => onAdd(query.trim())}>
              <Icon name="plus" size={18} />
              {q ? `Agregar "${query.trim()}" y registrar` : 'Agregar un gasto'}
            </Button>
          )}
        </div>
      ) : q ? (
        <ul className={TILES}>
          {matches.map((c) => <Tile key={c.id} concept={c} onPick={() => onPick(c)} />)}
        </ul>
      ) : (
        <>
          {top.length > 0 && (
            <section aria-labelledby="exp-top">
              <h3 id="exp-top" className="mt-2 mb-2.5 text-label font-semibold text-soft">Los que más usas</h3>
              <ul className={TILES}>
                {top.map((c) => <Tile key={c.id} concept={c} onPick={() => onPick(c)} />)}
              </ul>
            </section>
          )}

          {groups.length > 0 && (
            <section aria-labelledby="exp-all">
              <div className="mt-4 flex items-baseline justify-between gap-3">
                <h3 id="exp-all" className="text-label font-semibold text-soft">
                  {top.length > 0 ? 'Todos tus gastos' : 'Tus gastos'}
                </h3>
                <Button variant="ghost" size="sm" onClick={onEditList}>Editar la lista</Button>
              </div>
              <div className="mt-1.5">
                {groups.map((g) => (
                  <div key={g.name} className="grid gap-1.5 border-t border-line py-2 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center sm:gap-3">
                    <span className="text-label font-semibold text-muted">{g.name}</span>
                    <ul className="flex flex-wrap gap-1.5" aria-label={g.name}>
                      {g.items.map((c) => (
                        <li key={c.id}>
                          <button type="button" className={pillClass} onClick={() => onPick(c)}>{c.name}</button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {suggested && <SuggestedCatalogModal onClose={() => setSuggested(false)} />}
    </div>
  );
}
