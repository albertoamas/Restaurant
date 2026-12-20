import { Wordmark } from '../ui/BrandLogo';

/** Hoja de cuaderno rayada con margen rojo: el renglón cambia de alto con la pantalla. */
const NOTEBOOK_PAPER = {
  backgroundImage: [
    'linear-gradient(90deg, transparent var(--margin), var(--color-notebook-margin) var(--margin) calc(var(--margin) + 2px), transparent calc(var(--margin) + 2px))',
    'repeating-linear-gradient(var(--color-notebook) 0 calc(var(--line) - 1px), var(--color-notebook-rule) calc(var(--line) - 1px) var(--line))',
  ].join(','),
};

/** Borde dentado del papel térmico, al pie del ticket. */
const TICKET_EDGE = {
  backgroundImage: 'radial-gradient(circle at 6px 0, var(--color-paper-ticket) 6px, transparent 6.5px)',
  backgroundSize: '12px 8px',
};

const NOTES: { text: string; crossed?: boolean; doubt?: boolean }[] = [
  { text: 'Ventas sábado' },
  { text: 'salteñas 45 x 10', crossed: true },
  { text: 'pique 6 x 65', crossed: true },
  { text: 'api ... ?' },
  { text: 'total 1.260', crossed: true },
  { text: 'total 1.240' },
  { text: '¿faltan 20 Bs?', doubt: true },
];

const TICKET: [string, string][][] = [
  [['Esperado', '1240.00'], ['Contado', '1240.00'], ['Diferencia', '0.00']],
  [['Pedidos', '86'], ['QR', '610.00'], ['Efectivo', '630.00']],
];

/**
 * Ilustración de la portada: cómo se cierra el día hoy (un cuaderno con sumas tachadas) y cómo
 * se cierra con YankoPOS (el ticket de cierre que cuadra). Son objetos de papel: sus colores no
 * cambian con el tema.
 */
export function NotebookVsTicket() {
  return (
    <figure
      className="relative mx-auto h-[360px] w-full max-w-[360px] sm:h-[440px] sm:max-w-[520px]"
      aria-label="Una hoja de cuaderno con sumas tachadas junto a un ticket de cierre de caja que dice Cuadra"
    >
      <div
        aria-hidden="true"
        className="absolute left-0 top-2 h-[300px] w-[220px] -rotate-[5deg] rounded-sm px-2.5 pt-[26px] pl-[40px] font-hand text-[21px] leading-[24px] text-pen shadow-floating [--line:24px] [--margin:30px] sm:h-[380px] sm:w-[300px] sm:pt-[34px] sm:pl-[52px] sm:text-[25px] sm:leading-[28px] sm:[--line:28px] sm:[--margin:38px]"
        style={NOTEBOOK_PAPER}
      >
        {NOTES.map((n) => (
          <p
            key={n.text}
            className={
              n.crossed ? 'text-pen-faded line-through decoration-primary-600'
                : n.doubt ? 'font-bold text-primary-600'
                : ''
            }
          >
            {n.text}
          </p>
        ))}
      </div>

      <div
        aria-hidden="true"
        className="absolute right-0 top-[60px] w-[200px] rotate-3 bg-paper-ticket px-3.5 pt-4 pb-5 font-mono text-[11.5px] leading-[1.55] text-paper-ink shadow-overlay sm:right-1.5 sm:top-10 sm:w-[250px] sm:px-[18px] sm:pt-5 sm:pb-6 sm:text-[13px]"
      >
        <div className="text-center">
          <Wordmark tone="ticket" className="text-[20px]" />
          <p className="mt-1">Cierre de caja</p>
          <p>Sábado 21:15</p>
        </div>
        {TICKET.map((block, i) => (
          <div key={i} className="mt-2.5 border-t border-dashed border-paper-rule pt-2.5">
            {block.map(([label, value]) => (
              <p key={label} className="flex justify-between"><span>{label}</span><span>{value}</span></p>
            ))}
          </div>
        ))}
        <p className="mt-3 -rotate-[4deg] rounded-md border-[3px] border-paper-stamp pt-1.5 pb-1 text-center font-display text-[28px] font-extrabold uppercase leading-none text-paper-stamp sm:text-[34px]">
          Cuadra
        </p>
        <span className="absolute inset-x-0 -bottom-2 h-2" style={TICKET_EDGE} />
      </div>
    </figure>
  );
}
