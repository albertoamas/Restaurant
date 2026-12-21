import { whatsappUrl } from '../../contact';
import { LANDING_CONTAINER } from './parts';

const FAQS: { q: string; a: string }[] = [
  {
    q: '¿Tengo que comprar equipos?',
    a: 'No. Funciona en el celular, la tablet o la computadora que ya tienes, con Android, iPhone o Windows. Se instala como una app desde el navegador.',
  },
  {
    q: '¿Necesito internet?',
    a: 'Sí, con el wifi del local o los datos del celular. Tus ventas quedan guardadas en la nube: si se te daña o pierdes el equipo, no pierdes nada.',
  },
  {
    q: '¿Puedo ver mis ventas desde mi casa?',
    a: 'Sí. Entras con tu cuenta de dueño desde tu celular y ves las ventas y la caja al momento, de cada cajero y cada sucursal.',
  },
  {
    q: '¿Cuánto cuesta?',
    a: 'Una mensualidad desde Bs 220 según el plan, sin comisión por venta. La instalación es un pago único de Bs 350: vamos a tu local, cargamos tus productos y capacitamos a tu equipo.',
  },
  {
    q: '¿En cuánto tiempo está listo?',
    a: 'En un día. Nos pasas tu menú, cargamos tus productos y te dejamos vendiendo con tu equipo capacitado.',
  },
  {
    q: '¿Hay contrato? ¿Puedo cancelar?',
    a: 'Pagas mes a mes, sin contrato de permanencia. Puedes cancelar cuando quieras escribiéndonos.',
  },
];

const FAQ_JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

/**
 * Preguntas frecuentes de la página de inicio. `<details>` nativo: el texto de cada respuesta
 * está en el HTML aunque esté cerrada, así Google la lee. El JSON-LD (FAQPage) repite las mismas.
 */
export function FaqSection() {
  return (
    <section id="preguntas" className="scroll-mt-16 py-14 sm:py-24">
      <div className={`${LANDING_CONTAINER} grid gap-6 lg:grid-cols-[minmax(0,340px)_1fr] lg:gap-16`}>
        <div>
          <h2 className="font-display text-[44px] font-extrabold uppercase leading-[0.92] sm:text-[64px]">
            Preguntas frecuentes
          </h2>
          <p className="mt-4 text-body text-soft">
            ¿No está tu duda?{' '}
            <a
              href={whatsappUrl('Hola, tengo una consulta sobre YankoPOS.')}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary-700 underline underline-offset-2 dark:text-primary-400"
            >
              Pregúntanos por WhatsApp
            </a>
            .
          </p>
        </div>

        <div className="border-b border-line">
          {FAQS.map((f, i) => (
            <details key={f.q} open={i === 0} className="group border-t border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-control py-4 text-[18px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60 [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden="true" className="text-[26px] font-medium leading-none text-primary-700 transition-transform group-open:rotate-45 motion-reduce:transition-none dark:text-primary-400">
                  +
                </span>
              </summary>
              <p className="max-w-[60ch] pb-5 text-body text-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
      {/* Bloque de datos, no se ejecuta: la CSP no lo bloquea. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: FAQ_JSON_LD }} />
    </section>
  );
}
