import { useRef, useState, type KeyboardEvent } from 'react';
import posCart from '../../assets/landing/pos-cart.webp';
import pay from '../../assets/landing/pay.webp';
import orders from '../../assets/landing/orders.webp';
import kitchen from '../../assets/landing/kitchen.webp';
import report from '../../assets/landing/report.webp';
import { LANDING_CONTAINER } from './parts';

/** Capturas reales de la app con datos de prueba: 1280x920, tema claro, menú contraído, WebP de 1600 px. */
const SCREENS: { id: string; label: string; img: string; text: string }[] = [
  { id: 'vender', label: 'Vender', img: posCart, text: 'Tocas los productos y el pedido se arma solo, con el total a la vista. Las fotos son opcionales: sin foto, cada producto lleva su inicial y el color de su categoría.' },
  { id: 'cobrar', label: 'Cobrar', img: pay, text: 'Eliges cómo pagó el cliente: efectivo, QR de tu banco o transferencia. Si pagan entre dos, divides el pago. El cliente es opcional.' },
  { id: 'pedidos', label: 'Pedidos', img: orders, text: 'Los pedidos del día en un lugar, con su estado y lo que falta cobrar. Si la mesa pide algo más, lo añades al mismo pedido.' },
  { id: 'cocina', label: 'Cocina', img: kitchen, text: 'La cocina ve cada pedido con su número y lo marca al prepararlo y al entregarlo. Suena cuando llega uno nuevo.' },
  { id: 'reportes', label: 'Reportes', img: report, text: 'Ventas, gastos y ganancia del día, la semana o el mes. Cómo te pagaron y qué tipo de pedido se vende más. Se exporta a Excel.' },
];

/** "Así se ve en tu local": una captura real por pestaña, con una frase que la explica. */
export function ScreenShowcase() {
  const [active, setActive] = useState(1);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const screen = SCREENS[active];

  /** Flechas, Inicio y Fin mueven entre pestañas (patrón de pestañas de WAI-ARIA). */
  function onKeyDown(e: KeyboardEvent) {
    const last = SCREENS.length - 1;
    const next =
      e.key === 'ArrowRight' ? (active === last ? 0 : active + 1)
        : e.key === 'ArrowLeft' ? (active === 0 ? last : active - 1)
        : e.key === 'Home' ? 0
        : e.key === 'End' ? last
        : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <section id="ver" className="scroll-mt-16 py-14 sm:py-24">
      <div className={LANDING_CONTAINER}>
        <h2 className="text-center font-display text-[40px] font-extrabold uppercase leading-[0.92] sm:text-[64px]">
          Así se ve en tu local
        </h2>

        <div
          role="tablist"
          aria-label="Pantallas de YankoPOS"
          onKeyDown={onKeyDown}
          className="mx-auto mt-7 flex w-max max-w-full flex-wrap justify-center gap-1.5 rounded-card bg-surface-2 p-1.5"
        >
          {SCREENS.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => { tabs.current[i] = el; }}
              id={`lp-tab-${s.id}`}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-controls="lp-screen"
              tabIndex={i === active ? 0 : -1}
              onClick={() => setActive(i)}
              className={`min-h-11 rounded-control px-4 text-body font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60 ${
                i === active ? 'bg-surface-card text-main shadow-sm' : 'text-soft hover:text-main'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div
          id="lp-screen"
          role="tabpanel"
          aria-labelledby={`lp-tab-${screen.id}`}
          className="mt-8 grid items-center gap-6 lg:grid-cols-[2.2fr_1fr] lg:gap-12"
        >
          <div className="lp-device">
            <img
              key={screen.id}
              src={screen.img}
              width={1600}
              height={1150}
              loading="lazy"
              alt={`Pantalla ${screen.label} de YankoPOS`}
              className="lp-shot animate-fade"
            />
          </div>
          <div>
            <h3 className="font-display text-[32px] font-extrabold uppercase leading-none sm:text-[42px]">{screen.label}</h3>
            <p className="mt-2.5 text-[18px] text-soft">{screen.text}</p>
          </div>
        </div>

        <p className="mt-6 text-center text-label text-muted">Capturas reales de YankoPOS con datos de prueba.</p>
      </div>
    </section>
  );
}
