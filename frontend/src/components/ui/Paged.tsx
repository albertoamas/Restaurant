import { useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import { pageCount, type Pager } from '../../hooks/usePagedQuery';

/** Páginas a mostrar: la primera, la última y las vecinas de la actual; `null` es un salto. */
export function pageItems(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const from = Math.max(2, Math.min(page - 1, pages - 4));
  const to   = Math.min(pages - 1, Math.max(page + 1, 5));
  const items: (number | null)[] = [1];
  if (from > 2) items.push(null);
  for (let p = from; p <= to; p += 1) items.push(p);
  if (to < pages - 1) items.push(null);
  items.push(pages);
  return items;
}

const BUTTON = 'inline-flex h-11 min-w-11 items-center justify-center rounded-control px-2 text-body font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60';
const IDLE = 'text-soft hover:bg-surface-2 hover:text-main disabled:cursor-not-allowed disabled:text-muted disabled:opacity-40 disabled:hover:bg-transparent';

/**
 * Una lista por páginas con su control debajo. Al cambiar de página la lista vuelve arriba y, hasta
 * que llega la nueva, la anterior queda atenuada. En celular el control es "2 de 13" con flechas.
 */
export function Paged({ pager, unit, children, footerClass = 'mt-4', className = '' }: {
  pager: Pager;
  /** Singular y plural de lo que se lista. Sin esto, con una sola página no se muestra nada. */
  unit?: [one: string, many: string];
  children: ReactNode;
  /** Bordes y márgenes del pie: dentro de una tarjeta va con línea; suelto, con margen. */
  footerClass?: string;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const { page, pageSize, total, setPage, turning } = pager;
  const pages = pageCount(total, pageSize);

  const go = (next: number) => {
    setPage(next);
    root.current?.scrollIntoView({ block: 'start' });
  };

  const noun = unit ? ` ${total === 1 ? unit[0] : unit[1]}` : '';
  const summary = pages > 1
    ? `${(page - 1) * pageSize + 1} a ${Math.min(page * pageSize, total)} de ${total}${noun}`
    : `${total}${noun}`;

  return (
    <div ref={root} className={`scroll-mt-12 ${className}`}>
      <div aria-busy={turning} className={turning ? 'pointer-events-none opacity-50 transition-opacity' : 'transition-opacity'}>
        {children}
      </div>
      {(pages > 1 || unit) && (
        <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${footerClass}`}>
          <p className="text-label text-soft tabular-nums" aria-live="polite">{summary}</p>
          {pages > 1 && (
            <nav aria-label="Páginas" className="flex items-center gap-1">
              <button type="button" aria-label="Página anterior" className={`${BUTTON} ${IDLE}`} disabled={page <= 1} onClick={() => go(page - 1)}>
                <Icon name="chevron-left" size={18} />
              </button>
              <span className="px-1 text-label font-semibold text-main tabular-nums sm:hidden">{page} de {pages}</span>
              <ul className="hidden items-center gap-1 sm:flex">
                {pageItems(page, pages).map((p, i) => (
                  <li key={p ?? `gap-${i}`}>
                    {p === null ? (
                      <span aria-hidden="true" className="inline-flex w-6 justify-center text-muted">...</span>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Página ${p}`}
                        aria-current={p === page ? 'page' : undefined}
                        className={`${BUTTON} ${p === page ? 'bg-ink text-on-ink' : IDLE}`}
                        onClick={() => { if (p !== page) go(p); }}
                      >
                        {p}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <button type="button" aria-label="Página siguiente" className={`${BUTTON} ${IDLE}`} disabled={page >= pages} onClick={() => go(page + 1)}>
                <Icon name="chevron-right" size={18} />
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
