import { useState } from 'react';
import toast from 'react-hot-toast';
import { OrderNumberResetPeriod } from '@pos/shared';
import { ordersApi } from '../../api/orders.api';
import { tenantsApi } from '../../api/tenants.api';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ConfirmModal } from '../ui/ConfirmModal';
import { Icon } from '../ui/Icon';
import { SegmentedControl } from '../ui/SegmentedControl';
import { useSettingsStore } from '../../store/settings.store';
import { handleApiError } from '../../utils/api-error';

const PERIODS: { value: OrderNumberResetPeriod; label: string; hint: string }[] = [
  { value: OrderNumberResetPeriod.DAILY,    label: 'Cada día',     hint: 'Cada día el primer pedido vuelve a ser el 1.' },
  { value: OrderNumberResetPeriod.WEEKLY,   label: 'Cada semana',  hint: 'Cada lunes el primer pedido vuelve a ser el 1.' },
  { value: OrderNumberResetPeriod.BIWEEKLY, label: 'Cada 15 días', hint: 'El 1 y el 16 de cada mes el primer pedido vuelve a ser el 1.' },
  { value: OrderNumberResetPeriod.MONTHLY,  label: 'Cada mes',     hint: 'El primer pedido de cada mes vuelve a ser el 1.' },
  { value: OrderNumberResetPeriod.NEVER,    label: 'Nunca',        hint: 'La numeración sigue de largo y no vuelve al 1.' },
];

/** Cada cuándo vuelve a empezar el número de pedido, y reiniciarlo a mano (en todas las sucursales). */
export function OrderNumberingCard() {
  const period    = useSettingsStore((s) => s.orderNumberResetPeriod);
  const setPeriod = useSettingsStore((s) => s.setOrderNumberResetPeriod);
  const [savingPeriod, setSavingPeriod] = useState(false);
  const [nextPeriod, setNextPeriod]     = useState<OrderNumberResetPeriod | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting]       = useState(false);

  const next = PERIODS.find((p) => p.value === nextPeriod);

  const changePeriod = async () => {
    if (!next || savingPeriod) return;
    setSavingPeriod(true);
    try {
      await tenantsApi.updateSettings({ orderNumberResetPeriod: next.value });
      setPeriod(next.value);
      toast.success(next.value === OrderNumberResetPeriod.NEVER ? 'El número de pedido ya no se reinicia' : `El número de pedido se reinicia ${next.label.toLowerCase()}`);
      setNextPeriod(null);
    } catch (err) {
      handleApiError(err, 'Error al guardar la numeración');
    } finally {
      setSavingPeriod(false);
    }
  };

  const resetNow = async () => {
    setResetting(true);
    try {
      await ordersApi.resetSequence();
      toast.success('Listo: el próximo pedido de cada sucursal es el 1');
      setConfirmReset(false);
    } catch (err) {
      handleApiError(err, 'Error al reiniciar el contador');
    } finally {
      setResetting(false);
    }
  };

  return (
    <Card>
      <h3 className="text-heading font-semibold text-main">Numeración de pedidos</h3>
      <p className="mt-0.5 text-label text-soft">Cada cuándo vuelve a empezar el número de pedido.</p>

      <div className="mt-5 flex flex-col items-start gap-3">
        <SegmentedControl
          wrap
          label="Reinicio del número de pedido"
          value={period}
          onChange={(value) => { if (value !== period) setNextPeriod(value); }}
          options={PERIODS}
        />
        <p className="text-label text-soft">{PERIODS.find((p) => p.value === period)?.hint}</p>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-label text-soft">Para empezar de nuevo hoy, por ejemplo al abrir una temporada.</p>
        <Button variant="secondary" onClick={() => setConfirmReset(true)} className="shrink-0">
          <Icon name="refresh" size={16} />
          Reiniciar contador ahora
        </Button>
      </div>

      <ConfirmModal
        isOpen={next !== undefined}
        onClose={() => setNextPeriod(null)}
        onConfirm={changePeriod}
        loading={savingPeriod}
        title="Cambiar la numeración"
        message={`${next?.hint ?? ''} El próximo pedido puede empezar en otro número y repetir uno de hoy: mejor cámbialo antes de abrir. Los pedidos ya hechos conservan su número.`}
        confirmLabel="Cambiar"
        cancelLabel="Volver"
      />

      <ConfirmModal
        isOpen={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetNow}
        loading={resetting}
        title="Reiniciar el contador de pedidos"
        message="El próximo pedido de cada sucursal empieza en el 1. Los pedidos ya hechos conservan su número."
        confirmLabel="Reiniciar"
        cancelLabel="Volver"
      />
    </Card>
  );
}
