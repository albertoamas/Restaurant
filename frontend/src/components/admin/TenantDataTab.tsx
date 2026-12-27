import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import type { TenantDataSummaryDto } from '@pos/shared';
import { adminApi, type TenantRow } from '../../api/admin.api';
import { ActionList, ActionRow } from '../ui/ActionRow';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import { handleApiError } from '../../utils/api-error';
import { TenantWipeModal, type WipeKind } from './TenantWipeModal';

/** Lo que un negocio tiene guardado, y las dos formas de borrarlo. */
export function TenantDataTab({ tenant, onDeleted }: { tenant: TenantRow; onDeleted: () => void }) {
  const [data, setData] = useState<TenantDataSummaryDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [wipe, setWipe] = useState<WipeKind | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    adminApi.getTenantData(tenant.id).then(setData).catch((err) => {
      setFailed(true);
      handleApiError(err, 'No se pudieron contar sus datos');
    });
  }, [tenant.id]);
  useEffect(load, [load]);

  const confirm = async (confirmName: string, customers: boolean) => {
    try {
      if (wipe === 'reset') {
        await adminApi.resetTenant(tenant.id, { confirmName, customers });
        toast.success(`${tenant.name} empieza de cero`);
        setWipe(null);
        load();
      } else {
        const { photosDeleted } = await adminApi.deleteTenant(tenant.id, confirmName);
        toast.success(`${tenant.name} eliminado`);
        if (!photosDeleted) toast.error('Sus datos se borraron, pero quedaron fotos en el servidor. Avisa a soporte.', { duration: 10000 });
        onDeleted();
      }
    } catch (err) {
      handleApiError(err, wipe === 'reset' ? 'No se pudo reiniciar' : 'No se pudo eliminar');
    }
  };

  // Sin saber cuánto se borraría no se puede confirmar.
  if (failed) return <Button variant="secondary" onClick={load}>Volver a intentar</Button>;
  if (!data) return <Skeleton variant="rect" h="220px" />;

  const counts: [string, number][] = [
    ['Pedidos', data.orders], ['Cajas', data.cashSessions], ['Gastos', data.expenses],
    ['Sorteos', data.raffles], ['Clientes', data.customers], ['Productos', data.products],
  ];

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-3 gap-2">
        {counts.map(([label, n]) => (
          <div key={label} className="rounded-control border border-line bg-surface-2 px-3 py-2.5">
            <dt className="text-caption text-muted">{label}</dt>
            <dd className="mt-0.5 text-body font-semibold tabular-nums text-main">{n.toLocaleString('es-BO')}</dd>
          </div>
        ))}
      </dl>

      <ActionList>
        <ActionRow
          icon="refresh"
          title="Reiniciar negocio"
          description="Borra las ventas de prueba. Conserva productos, equipo y configuración."
          onClick={() => setWipe('reset')}
          danger
        />
        <ActionRow
          icon="trash"
          title="Eliminar negocio"
          description={tenant.isActive ? 'Primero suspéndelo, en la pestaña Negocio.' : 'Borra todo para siempre.'}
          onClick={() => setWipe('delete')}
          disabled={tenant.isActive}
          danger
        />
      </ActionList>

      {wipe && <TenantWipeModal kind={wipe} name={tenant.name} data={data} onClose={() => setWipe(null)} onConfirm={confirm} />}
    </div>
  );
}
