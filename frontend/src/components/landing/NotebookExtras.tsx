import type { ReactNode } from 'react';
import { LANDING_CONTAINER } from './parts';

function Item({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <li>
      <div aria-hidden="true" className="flex min-h-[150px] items-center [&>*]:w-full">{children}</div>
      <h3 className="mt-4 font-display text-[30px] font-extrabold uppercase leading-none">{title}</h3>
      <p className="mt-2 text-[17px] text-soft">{text}</p>
    </li>
  );
}

const EXPENSES: [string, string][] = [['Garrafa de gas', '22.50'], ['Pan para sándwich', '40.00']];

/** "Y lo que antes iba al cuaderno": gastos, equipo, clientes y sorteos, cada uno con su papel. */
export function NotebookExtras() {
  return (
    <section className="py-14 sm:py-24">
      <div className={LANDING_CONTAINER}>
        <h2 className="max-w-[14em] font-display text-[40px] font-extrabold uppercase leading-[0.92] sm:text-[64px]">
          Y lo que antes iba al cuaderno
        </h2>
        <ul className="mt-10 grid items-start gap-10 md:grid-cols-3 md:gap-8">
          <Item title="Gastos" text="Anotas la compra del día con un toque y a fin de mes sabes en qué se fue la plata.">
            <div className="lp-receipt">
              {EXPENSES.map(([label, value]) => (
                <p key={label} className="flex justify-between gap-2"><span>{label}</span><span>{value}</span></p>
              ))}
              <p className="mt-1.5 flex justify-between gap-2 font-semibold"><span>Gastos de hoy</span><span>62.50</span></p>
            </div>
          </Item>

          <Item title="Cajeros y sucursales" text="Cada cajero entra con su cuenta y ves la caja de cada uno, en cada sucursal.">
            <div className="flex rotate-[1.5deg] gap-2.5">
              {[['Ana', 'Caja 1, Centro'], ['Luis', 'Caja 2, Cala Cala']].map(([name, place]) => (
                <div key={name} className="lp-badge flex-1">
                  <b className="block font-display text-[22px] font-extrabold uppercase leading-none">{name}</b>
                  <span className="text-caption text-chat-meta">{place}</span>
                </div>
              ))}
            </div>
          </Item>

          <Item title="Clientes y sorteos" text="Sabes quién vuelve, y si haces un sorteo los tickets salen solos con cada compra.">
            <div className="lp-raffle grid grid-cols-[auto_1fr] items-center gap-3 p-3.5">
              <b className="font-display text-[40px] font-extrabold leading-none text-primary-600">N° 128</b>
              <span className="text-[15px] leading-snug">Ticket de sorteo de María R.<br />por su compra de Bs 85</span>
            </div>
          </Item>
        </ul>
      </div>
    </section>
  );
}
