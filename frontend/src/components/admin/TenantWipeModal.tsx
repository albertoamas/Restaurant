import { useId, useState } from 'react';
import type { TenantDataSummaryDto } from '@pos/shared';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Notice } from '../ui/Notice';
import { Toggle } from '../ui/Toggle';

export type WipeKind = 'reset' | 'delete';

const count = (n: number, one: string, many: string) => `${n.toLocaleString('es-BO')} ${n === 1 ? one : many}`;
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Última parada antes de borrar: qué se va, qué queda, y el nombre escrito a mano. */
export function TenantWipeModal({ kind, name, data, onClose, onConfirm }: {
  kind: WipeKind;
  name: string;
  data: TenantDataSummaryDto;
  onClose: () => void;
  onConfirm: (confirmName: string, customers: boolean) => Promise<void>;
}) {
  const formId = useId();
  const [typed, setTyped] = useState('');
  const [customers, setCustomers] = useState(false);
  const [working, setWorking] = useState(false);
  const reset = kind === 'reset';
  const valid = sameName(typed, name);

  const customersLabel = count(data.customers, 'cliente', 'clientes');
  const erased = [
    data.orders > 0 && count(data.orders, 'pedido con sus cobros', 'pedidos con sus cobros'),
    data.cashSessions > 0 && count(data.cashSessions, 'caja', 'cajas'),
    data.expenses > 0 && count(data.expenses, 'gasto', 'gastos'),
    data.raffles > 0 && count(data.raffles, 'sorteo', 'sorteos'),
    data.customers > 0 && (!reset || customers) && customersLabel,
    !reset && data.products > 0 && `${count(data.products, 'producto', 'productos')} y sus fotos`,
    !reset && count(data.users, 'cuenta de acceso', 'cuentas de acceso'),
    !reset && count(data.branches, 'sucursal', 'sucursales'),
  ].filter((line): line is string => typeof line === 'string');
  const keepsCustomers = data.customers > 0 && !customers;
  const kept = reset
    ? `${keepsCustomers ? `${customersLabel}, productos` : 'Productos'}, categorías, fotos, sucursales, equipo, configuración y mensualidades. El número de pedido vuelve a 1.`
    : data.payments > 0
      ? `Solo tu registro de ${count(data.payments, 'mensualidad cobrada', 'mensualidades cobradas')}, en Cobros.`
      : 'Nada. No tiene mensualidades cobradas.';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setWorking(true);
    try { await onConfirm(typed.trim(), customers); } finally { setWorking(false); }
  };

  return (
    <Modal
      isOpen
      onClose={working ? () => {} : onClose}
      title={`${reset ? 'Reiniciar' : 'Eliminar'} ${name}`}
      footer={
        <div className="flex gap-3">
          <Button type="button" variant="secondary" fullWidth onClick={onClose} disabled={working}>Volver</Button>
          <Button type="submit" form={formId} variant="danger" fullWidth loading={working} disabled={!valid}>
            {reset ? 'Reiniciar' : 'Eliminar para siempre'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <div>
          <h3 className="text-label font-semibold text-danger-text">Se borra</h3>
          <ul className="mt-1 list-disc pl-5 text-body text-main">
            {erased.length > 0 ? erased.map((line) => <li key={line}>{line}</li>) : <li>Nada: todavía no tiene ventas ni gastos</li>}
          </ul>
        </div>
        <div>
          <h3 className="text-label font-semibold text-soft">Se conserva</h3>
          <p className="mt-1 text-body text-main">{kept}</p>
        </div>

        {reset && data.customers > 0 && (
          <div className="flex items-center justify-between gap-4 rounded-control border border-line px-3 py-2.5">
            <span className="text-body text-main">Borrar también los clientes</span>
            <Toggle checked={customers} onChange={() => setCustomers((v) => !v)} label="Borrar también los clientes" />
          </div>
        )}

        <Notice>
          No se puede deshacer.
          {reset && data.openCashSessions > 0 && ' Tiene la caja abierta: avísale antes, porque deberá abrirla de nuevo para vender.'}
        </Notice>

        <Input
          label={`Para confirmar, escribe: ${name}`}
          autoComplete="off"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
      </form>
    </Modal>
  );
}
