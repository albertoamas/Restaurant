import type { ReactNode } from 'react';
import { bs } from '../../utils/money';
import { LANDING_CONTAINER, SectionTitle } from './parts';

/** Pedazo de la pantalla real dentro de un cuadro: ilustra, no se usa (lo explica el texto). */
function Screen({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="mt-auto rounded-control border border-line bg-surface-page p-3 text-label">
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <p className="flex items-center justify-between gap-2 [&+&]:mt-1.5">
      <span>{label}</span>
      {value}
    </p>
  );
}

const Big = ({ children }: { children: ReactNode }) => (
  <span className="font-display text-heading font-extrabold">{children}</span>
);

function Card({ title, text, wide = false, children }: { title: string; text: string; wide?: boolean; children: ReactNode }) {
  return (
    <li className={`flex flex-col gap-4 rounded-card border border-line bg-surface-card p-5 sm:p-6 ${wide ? 'sm:col-span-2' : ''}`}>
      <div>
        <h3 className="font-display text-[28px] font-extrabold uppercase leading-none">{title}</h3>
        <p className="mt-1.5 text-body text-soft">{text}</p>
      </div>
      {children}
    </li>
  );
}

const TOP_PRODUCTS: [string, number][] = [['Salteña de pollo', 100], ['Pique macho', 62], ['Api con pastel', 38]];

/** "Lo que ganas": cada ventaja con un pedazo de la pantalla en lugar de un ícono. */
export function Advantages() {
  return (
    <section id="features" className="scroll-mt-16 pt-6 pb-14 sm:pb-20">
      <div className={LANDING_CONTAINER}>
        <SectionTitle kicker="Lo que ganas" title="Todo lo que pasa en tu local, anotado" />
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:mt-10 sm:grid-cols-2 lg:grid-cols-3">
          <Card wide title="Cobras en segundos" text="Tocas los productos y cobras con QR, efectivo o tarjeta. Si pagan entre dos, lo divides.">
            <Screen>
              <Row label="Pedido 24, para llevar" value={<Big>{bs(75)}</Big>} />
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-center font-semibold">
                <span className="rounded-control border-2 border-primary-600 py-2 text-primary-700 dark:text-primary-400">QR</span>
                <span className="rounded-control border border-line bg-surface-card py-2">Efectivo</span>
                <span className="rounded-control border border-line bg-surface-card py-2">Tarjeta</span>
              </div>
              <p className="mt-2.5 rounded-control bg-primary-600 py-2.5 text-center font-display text-heading font-extrabold uppercase text-on-primary">
                Cobrar {bs(75)}
              </p>
            </Screen>
          </Card>

          <Card title="La caja cuadra" text="Al cerrar cuentas la plata y te dice si cuadra, sobró o faltó.">
            <Screen>
              <Row label="Esperado" value={<span>{bs(1240)}</span>} />
              <Row label="Contado" value={<span>{bs(1240)}</span>} />
              <p className="mt-2.5 text-center">
                <span className="inline-block -rotate-3 rounded-md border-[2.5px] border-success px-2.5 pt-1 pb-0.5 font-display text-heading font-extrabold uppercase text-success-text">
                  Cuadra
                </span>
              </p>
            </Screen>
          </Card>

          <Card title="La cocina lo ve al toque" text="Cada pedido aparece en la pantalla de cocina. Nadie grita comandas.">
            <Screen>
              <div className="flex gap-2">
                <p className="flex-1 rounded-control border border-line border-t-4 border-t-ink bg-surface-card p-2">
                  <Big>#31</Big><span className="block">2 Pique macho</span>
                </p>
                <p className="flex-1 rounded-control border border-line border-t-4 border-t-success bg-surface-card p-2">
                  <Big>#30</Big><span className="block">Listo</span>
                </p>
              </div>
            </Screen>
          </Card>

          <Card title="Sabes qué se vende" text="Lo más vendido, las horas fuertes y la ganancia después de gastos.">
            <Screen>
              {TOP_PRODUCTS.map(([name, pct]) => (
                <p key={name} className="flex items-center gap-2 [&+&]:mt-2">
                  <span className="w-[8.5em] shrink-0 truncate">{name}</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                    <span className="block h-full rounded-full bg-primary-500" style={{ width: `${pct}%` }} />
                  </span>
                </p>
              ))}
            </Screen>
          </Card>

          <Card title="Gastos sin cuaderno" text="Anotas la compra del día y ya se descuenta de la caja.">
            <Screen>
              <Row label="Garrafa de gas" value={<Big>{bs(22.5)}</Big>} />
              <Row label="Pan para sándwich" value={<Big>{bs(40)}</Big>} />
            </Screen>
          </Card>
        </ul>
        <p className="mt-5 text-body text-soft">
          <span className="font-semibold text-main">Y si creces:</span> varias sucursales, cajeros con su propia cuenta, clientes y sorteos.
        </p>
      </div>
    </section>
  );
}
