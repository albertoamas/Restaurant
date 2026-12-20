import { isUnlimited, SaasPlan, type PlanDto } from '@pos/shared';
import { usePlans } from '../../hooks/usePlans';
import { Skeleton } from '../ui/Skeleton';
import { whatsappUrl } from '../../contact';
import { ExternalButton, LANDING_CONTAINER } from './parts';
import { useReveal } from './useReveal';

type PlanMeta = { description: string; highlight: boolean };

const PLAN_META: Record<SaasPlan, PlanMeta> = {
  [SaasPlan.BASICO]:  { description: 'Para un local que empieza.', highlight: false },
  [SaasPlan.PRO]:     { description: 'Con cocina y más de un cajero.', highlight: true },
  [SaasPlan.NEGOCIO]: { description: 'Para varias sucursales.', highlight: false },
};

const PLAN_ORDER: SaasPlan[] = [SaasPlan.BASICO, SaasPlan.PRO, SaasPlan.NEGOCIO];

/** Lo que todos los planes incluyen: va una sola vez, no repetido en cada tarjeta. */
const COMMON = 'punto de venta, pedidos, caja y gastos, clientes y equipo.';

/** `-1` es "sin límite" en la BD. */
function limit(value: number, singular: string, plural: string, unlimited: string): string {
  if (isUnlimited(value)) return unlimited;
  return `${value} ${value === 1 ? singular : plural}`;
}

/** Lo que cambia entre planes, desde sus valores reales (cambiar un límite en /admin se ve aquí). */
function planLines(plan: PlanDto): { text: string; included: boolean }[] {
  return [
    { text: limit(plan.maxBranches, 'sucursal', 'sucursales', 'Sucursales ilimitadas'), included: true },
    { text: limit(plan.maxCashiers, 'cajero', 'cajeros', 'Cajeros ilimitados'), included: true },
    { text: isUnlimited(plan.maxProducts) ? 'Productos ilimitados' : `Hasta ${plan.maxProducts} productos`, included: true },
    // Solo se anuncia lo que el servidor hace cumplir de verdad.
    { text: 'Pantalla de cocina', included: plan.kitchenEnabled },
    { text: 'Sorteos para clientes', included: plan.rafflesEnabled },
    { text: 'Reportes avanzados', included: plan.advancedReports },
    {
      text: isUnlimited(plan.reportHistoryDays) ? 'Historial de reportes completo' : `Reportes de los últimos ${plan.reportHistoryDays} días`,
      included: true,
    },
    {
      text: isUnlimited(plan.maxStorageMb)
        ? 'Fotos de productos sin límite'
        : `${plan.maxStorageMb >= 1024 ? `${Math.round(plan.maxStorageMb / 1024)} GB` : `${plan.maxStorageMb} MB`} para fotos`,
      included: true,
    },
  ];
}

/** Cada plan es un ticket de papel; el destacado lleva el sello. */
function PlanCard({ plan }: { plan: PlanDto }) {
  const meta = PLAN_META[plan.id as SaasPlan] ?? PLAN_META[SaasPlan.BASICO];

  return (
    // Papel blanco también en tema oscuro: el botón de adentro usa los tokens claros.
    <article data-theme="light" className={`lp-plan flex flex-col px-6 pt-6 pb-8 ${meta.highlight ? 'md:-translate-y-3.5' : ''}`}>
      {meta.highlight && <span className="lp-plan-stamp">El más elegido</span>}

      <h3 className="font-display text-[34px] font-extrabold uppercase leading-none">{plan.displayName}</h3>
      <p className="mt-1 text-body text-chat-meta">{meta.description}</p>

      <p className="mt-5 flex items-baseline gap-1.5 border-b border-dashed border-paper-rule pb-4">
        <span className="font-semibold text-chat-meta">Bs</span>
        <span className="font-display text-[64px] font-extrabold leading-[0.9] tabular-nums">{plan.priceBs}</span>
        <span className="font-semibold text-chat-meta">al mes</span>
      </p>

      <ul className="mt-4 flex-1 space-y-1.5 font-mono text-[14px] leading-normal">
        {planLines(plan).map((l) => (
          <li key={l.text} className={`flex gap-2 ${l.included ? '' : 'lp-off'}`}>
            <span>
              {l.text}
              {!l.included && <span className="sr-only"> (no incluido)</span>}
            </span>
          </li>
        ))}
      </ul>

      <ExternalButton
        href={whatsappUrl(`Hola, me interesa el plan ${plan.displayName} de YankoPOS.`)}
        variant={meta.highlight ? 'primary' : 'secondary'}
        size="md"
        emphasis={meta.highlight}
        className="mt-6 w-full"
      >
        Quiero el {plan.displayName}
      </ExternalButton>
    </article>
  );
}

function Plans() {
  const { plans, loading, error } = usePlans();

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {PLAN_ORDER.map((id) => <Skeleton key={id} variant="rect" h="480px" />)}
      </div>
    );
  }
  if (error || plans.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface-card px-6 py-10 text-center">
        <p className="text-body text-soft">No se pudieron cargar los planes.</p>
        <ExternalButton href={whatsappUrl('Hola, quiero conocer los planes de YankoPOS.')} variant="secondary" size="md" className="mt-4">
          Pregúntanos por WhatsApp
        </ExternalButton>
      </div>
    );
  }

  const ordered = PLAN_ORDER.map((id) => plans.find((p) => p.id === id)).filter((p): p is PlanDto => p !== undefined);
  return (
    <div className="mx-auto grid max-w-[460px] grid-cols-1 items-start gap-10 pt-4 md:max-w-none md:grid-cols-3 md:gap-7">
      {ordered.map((plan) => <PlanCard key={plan.id} plan={plan} />)}
    </div>
  );
}

/** Precios: salen del servidor, así cambiar un plan en /admin se ve aquí. */
export function Pricing() {
  const ref = useReveal<HTMLElement>();

  return (
    <section ref={ref} data-reveal id="pricing" className="scroll-mt-16 py-14 sm:py-24">
      <div className={LANDING_CONTAINER}>
        <h2 className="max-w-[14em] font-display text-[40px] font-extrabold uppercase leading-[0.92] sm:text-[64px]">
          En bolivianos, sin comisión por venta
        </h2>
        <p className="mt-3 mb-10 text-[18px] text-soft">Todos incluyen {COMMON}</p>
        <Plans />
      </div>
    </section>
  );
}
