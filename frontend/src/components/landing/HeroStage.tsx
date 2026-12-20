import { Wordmark } from '../ui/BrandLogo';
import posCart from '../../assets/landing/pos-cart.webp';

const NOTES: { text: string; kind?: 'crossed' | 'doubt' }[] = [
  { text: 'Ventas sábado' },
  { text: 'salteñas 45 x 10', kind: 'crossed' },
  { text: 'pique 6 x 65', kind: 'crossed' },
  { text: 'api ... ?' },
  { text: 'total 1.260', kind: 'crossed' },
  { text: 'total 1.240' },
  { text: '¿faltan 20 Bs?', kind: 'doubt' },
];

const CLOSING: [string, string][] = [['Esperado', '1240.00'], ['Contado', '1240.00'], ['Diferencia', '0.00']];

/** Salteña dibujada: acompaña la escena, no informa nada. */
function Saltena() {
  return (
    <svg className="lp-food" style={{ left: '4%', bottom: '-3%', width: '17%' }} viewBox="0 0 200 130" aria-hidden="true">
      <defs>
        <linearGradient id="lp-saltena" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eaa94a" />
          <stop offset="1" stopColor="#c97a1f" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="118" rx="82" ry="10" fill="#000" opacity=".12" />
      <path d="M18 104C18 52 56 22 100 22s82 30 82 82z" fill="url(#lp-saltena)" />
      <path d="M18 104C18 52 56 22 100 22s82 30 82 82z" fill="none" stroke="#9a5212" strokeWidth="2" opacity=".35" />
      <path d="M30 72q10-14 22-6q8-16 22-8q10-14 26-8q14-8 26 6q14-6 22 8q12-4 20 10" fill="none" stroke="#a65e18" strokeWidth="7" strokeLinecap="round" />
      <path d="M30 70q10-14 22-6q8-16 22-8q10-14 26-8q14-8 26 6q14-6 22 8q12-4 20 10" fill="none" stroke="#f3c06a" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M44 96q30 6 56 0" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".25" fill="none" />
    </svg>
  );
}

/** Vaso de api morado, humeante. */
function Api() {
  return (
    <svg className="lp-food" style={{ right: '19%', bottom: '-5%', width: '7%' }} viewBox="0 0 100 150" aria-hidden="true">
      <defs>
        <linearGradient id="lp-api" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8b3fa8" />
          <stop offset="1" stopColor="#5a1f74" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="143" rx="34" ry="6" fill="#000" opacity=".12" />
      <path d="M34 40q-6-12 2-22M50 38q-6-12 2-22M66 40q-6-12 2-22" stroke="#b5ad9f" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M16 50h68l-8 88q-1 6-7 6H31q-6 0-7-6z" fill="#e9e4f3" opacity=".9" />
      <path d="M20 62h60l-7 72q-1 5-6 5H33q-5 0-6-5z" fill="url(#lp-api)" />
      <path d="M28 66l4 66" stroke="#fff" strokeWidth="4" opacity=".35" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Escena de la portada: la pantalla real de YankoPOS en una tablet, entre el cuaderno de siempre
 * (sumas tachadas, "¿faltan 20 Bs?") y el ticket de cierre que dice Cuadra.
 */
export function HeroStage() {
  return (
    <div className="lp-stage mt-10 text-left sm:mt-14">
      <div className="lp-notebook" aria-hidden="true">
        {NOTES.map((n) => (
          <p key={n.text} className={n.kind === 'crossed' ? 'lp-crossed' : n.kind === 'doubt' ? 'lp-doubt' : undefined}>
            {n.text}
          </p>
        ))}
      </div>

      <div className="lp-device">
        <img
          src={posCart}
          width={1600}
          height={1150}
          fetchPriority="high"
          alt="Pantalla Vender de YankoPOS en una tablet, con un pedido de Bs 207"
        />
      </div>

      <div className="lp-ticket" aria-hidden="true">
        <div className="text-center">
          <Wordmark tone="ticket" className="text-[1.7em]" />
          <p>Cierre de caja</p>
          <p>Sábado 21:15</p>
        </div>
        <div className="mt-[0.8em] border-t border-dashed border-paper-rule pt-[0.8em]">
          {CLOSING.map(([label, value]) => (
            <p key={label} className="flex justify-between gap-2"><span>{label}</span><span>{value}</span></p>
          ))}
        </div>
        <span className="lp-stamp">Cuadra</span>
      </div>

      <Saltena />
      <Api />
    </div>
  );
}
