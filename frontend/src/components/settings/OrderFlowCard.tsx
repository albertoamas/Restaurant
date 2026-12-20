import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { OrderFlow } from '@pos/shared';
import { tenantsApi } from '../../api/tenants.api';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { useAuth } from '../../context/auth.context';
import { useSettingsStore } from '../../store/settings.store';
import { handleApiError } from '../../utils/api-error';

const OPTIONS: { value: OrderFlow; title: string; forWho: string; steps: { label: string; tone: string }[]; points: string[] }[] = [
  {
    value: OrderFlow.KITCHEN,
    title: 'Con preparación',
    forWho: 'Restaurantes, pollerías, comida rápida con cocina.',
    steps: [
      { label: 'Pendiente',  tone: 'bg-warning-soft text-warning-text' },
      { label: 'Preparando', tone: 'bg-info-soft text-info-text' },
      { label: 'Entregado',  tone: 'bg-success-soft text-success-text' },
    ],
    points: [
      'Pedidos muestra cada pedido con su fase y su botón.',
      'Pantalla de Cocina y comanda impresa.',
      'Tiempos de preparación en Pedidos.',
    ],
  },
  {
    value: OrderFlow.COUNTER,
    title: 'Al momento',
    forWho: 'Heladerías, cafeterías, juguerías, mostrador.',
    steps: [{ label: 'Entregado al cobrar', tone: 'bg-success-soft text-success-text' }],
    points: [
      'El pedido nace entregado: no hay nada que mover.',
      'Pedidos es la lista de ventas del día y lo que falta cobrar.',
      'Sin Cocina, sin comanda y sin tiempos de espera.',
    ],
  },
];

/** Cómo salen los pedidos del negocio: con preparación (restaurante) o al momento (mostrador). */
export function OrderFlowCard() {
  const { refreshUser } = useAuth();
  const saved = useSettingsStore((s) => s.orderFlow);
  const setSaved = useSettingsStore((s) => s.setOrderFlow);
  const [choice, setChoice] = useState<OrderFlow>(saved);
  const [openOrders, setOpenOrders] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setChoice(saved); }, [saved]);

  // Pasar a "al momento" entrega lo que está sin entregar: se cuenta para avisarlo antes.
  const goingCounter = choice === OrderFlow.COUNTER && saved !== OrderFlow.COUNTER;
  useEffect(() => {
    if (!goingCounter) return;
    let alive = true;
    tenantsApi.openOrders().then((n) => { if (alive) setOpenOrders(n); }).catch(() => {});
    return () => { alive = false; };
  }, [goingCounter]);

  const dirty = choice !== saved;

  const save = async () => {
    setSaving(true);
    try {
      await tenantsApi.updateSettings({ orderFlow: choice });
      setSaved(choice);
      // Relee /auth/me: el menú quita o vuelve a mostrar Cocina.
      await refreshUser();
      toast.success(choice === OrderFlow.COUNTER ? 'Listo: los pedidos salen al momento' : 'Listo: los pedidos pasan por preparación');
    } catch (err) {
      handleApiError(err, 'Error al guardar cómo salen los pedidos');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <h3 className="text-heading font-semibold text-main">Cómo salen los pedidos</h3>
      <p className="mt-0.5 text-label text-soft">Según si preparan cada pedido o lo entregan al cobrar.</p>

      <div role="radiogroup" aria-label="Cómo salen los pedidos" className="mt-5 grid gap-3 md:grid-cols-2">
        {OPTIONS.map((o) => {
          const active = choice === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setChoice(o.value)}
              className={[
                'relative rounded-card border-2 p-4 text-left transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60',
                active ? 'border-primary-500 bg-primary-50' : 'border-line bg-surface-card hover:border-line-strong',
              ].join(' ')}
            >
              <span
                aria-hidden="true"
                className={`absolute right-4 top-4 h-5 w-5 rounded-full border-2 ${active ? 'border-primary-600 shadow-[inset_0_0_0_4px_var(--color-primary-600)]' : 'border-line-strong'}`}
              />
              <span className="block pr-8 font-display text-title font-extrabold uppercase leading-none text-main">{o.title}</span>
              <span className="mt-1 block text-label text-soft">{o.forWho}</span>
              <span className="mt-3 flex flex-wrap items-center gap-1.5">
                {o.steps.map((s, i) => (
                  <span key={s.label} className="flex items-center gap-1.5">
                    {i > 0 && <span className="text-caption text-muted">luego</span>}
                    <span className={`rounded-full px-2.5 py-0.5 text-caption font-semibold ${s.tone}`}>{s.label}</span>
                  </span>
                ))}
              </span>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-label text-soft">
                {o.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </button>
          );
        })}
      </div>

      {goingCounter && openOrders > 0 && (
        <p className="mt-4 flex items-start gap-2 rounded-control border border-warning-line bg-warning-soft px-3 py-2.5 text-label text-warning-text">
          <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
          {openOrders === 1
            ? 'Hoy hay 1 pedido sin entregar. Al pasar a "Al momento" se marca como entregado; los cobros no cambian.'
            : `Hoy hay ${openOrders} pedidos sin entregar. Al pasar a "Al momento" se marcan como entregados; los cobros no cambian.`}
        </p>
      )}

      {dirty && (
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setChoice(saved)} disabled={saving}>Cancelar</Button>
          <Button onClick={save} loading={saving}>Guardar</Button>
        </div>
      )}
    </Card>
  );
}
