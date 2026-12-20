import { LANDING_CONTAINER } from './parts';
import { useReveal } from './useReveal';

/** Cinta de color al pie: por preparar (ámbar) o preparando (azul), como en la pantalla de cocina. */
const SLIPS: { n: number; items: string[]; tone: 'warning' | 'info' }[] = [
  { n: 31, items: ['2 Pique macho', '1 Refresco'], tone: 'info' },
  { n: 32, items: ['4 Salteña', '2 Api'], tone: 'warning' },
  { n: 33, items: ['1 Silpancho'], tone: 'warning' },
  { n: 34, items: ['3 Salteña', '1 Café'], tone: 'warning' },
];

/** "La cocina lo ve al toque": comandas que caen en la barra, una tras otra. */
export function KitchenRail() {
  const ref = useReveal<HTMLElement>();

  return (
    <section ref={ref} data-reveal className="bg-primary-500 py-14 text-white sm:py-24">
      <div className={LANDING_CONTAINER}>
        <h2 className="text-center font-display text-[40px] font-extrabold uppercase leading-[0.92] sm:text-[64px]">
          La cocina lo ve al toque
        </h2>
        <p className="mx-auto mt-3.5 max-w-[32em] text-center text-[18px]">
          Cada pedido llega a la pantalla de cocina con su número. Nadie grita comandas ni se pierde un papel.
        </p>
        <div className="lp-rail mt-9" role="img" aria-label="Cuatro comandas colgadas en la barra de la cocina">
          <div className="lp-slips">
            {SLIPS.map((s) => (
              <div key={s.n} className="lp-slip">
                <b>#{s.n}</b>
                {s.items.map((it) => <span key={it} className="block">{it}</span>)}
                <i className={s.tone === 'info' ? 'bg-info' : 'bg-warning'} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
