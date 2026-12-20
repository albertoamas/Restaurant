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

/**
 * Escena de la portada: la pantalla real de YankoPOS en una tablet, entre el cuaderno de siempre
 * (sumas tachadas y un "¿faltan 20 Bs?" sin resolver) y el ticket de cierre que dice Cuadra.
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

    </div>
  );
}
