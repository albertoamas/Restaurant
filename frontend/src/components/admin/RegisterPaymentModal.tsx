import { useEffect, useRef, useState } from 'react';
import type { BillingPeriod, RegisterTenantPaymentRequest, TenantBillingDto, TenantPaymentDto } from '@pos/shared';
import { adminApi } from '../../api/admin.api';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { handleApiError } from '../../utils/api-error';
import { periodLabel } from '../../utils/billing-messages';
import { bs } from '../../utils/money';
import { toBoliviaDateString } from '../../utils/timezone';

const periodKey = (p: BillingPeriod) => `${p.year}-${p.month}`;

function addMonths(p: BillingPeriod, n: number): BillingPeriod {
  const index = p.year * 12 + (p.month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/**
 * Meses que se pueden pagar: primero los adeudados (el más antiguo arriba) y después el actual y
 * los dos siguientes, para un pago adelantado. Los ya pagados no aparecen.
 */
function payablePeriods(row: TenantBillingDto, payments: TenantPaymentDto[]): BillingPeriod[] {
  const [year, month] = toBoliviaDateString(new Date()).split('-').map(Number);
  const current = { year, month };
  const paid = new Set(payments.map((p) => periodKey({ year: p.periodYear, month: p.periodMonth })));
  const seen = new Set<string>();
  return [...row.unpaid, current, addMonths(current, 1), addMonths(current, 2)].filter((p) => {
    const k = periodKey(p);
    if (paid.has(k) || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Confirmación del pago, con todo ya lleno: el mes más antiguo que debe y el monto de siempre.
 * Un clic en "Pagó" nunca registra nada solo; acá se revisa y se confirma.
 */
export function RegisterPaymentModal({ row, onClose, onSubmit }: {
  row: TenantBillingDto;
  onClose: () => void;
  onSubmit: (data: RegisterTenantPaymentRequest) => Promise<void>;
}) {
  const [options, setOptions] = useState<BillingPeriod[] | null>(null);
  const [periodId, setPeriodId] = useState('');
  const [amount, setAmount] = useState(row.monthlyAmountBs.toFixed(2));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Una sola carga por negocio: el panel admite pocos pedidos por minuto, y `row`/`onClose`
  // cambian de identidad con cada render del padre.
  const rowRef = useRef(row);
  const closeRef = useRef(onClose);
  useEffect(() => {
    let alive = true;
    adminApi.getPayments(rowRef.current.tenantId)
      .then((payments) => {
        if (!alive) return;
        const list = payablePeriods(rowRef.current, payments);
        setOptions(list);
        setPeriodId(list[0] ? periodKey(list[0]) : '');
      })
      .catch((err) => { if (alive) { handleApiError(err, 'No se pudieron cargar los pagos'); closeRef.current(); } });
    return () => { alive = false; };
  }, [row.tenantId]);

  const selected = options?.find((p) => periodKey(p) === periodId);
  const amountBs = Number(amount);
  const amountError = amount !== '' && !(amountBs > 0) ? 'Mayor a 0' : undefined;
  const valid = periodId !== '' && amount !== '' && !amountError;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const [periodYear, periodMonth] = periodId.split('-').map(Number);
    setSaving(true);
    try {
      await onSubmit({
        periodYear, periodMonth,
        amountBs: Math.round(amountBs * 100) / 100,
        note: note.trim() || undefined,
        // Si estaba suspendido, pagar lo reactiva: es lo que confirma el mensaje de renovación.
        reactivate: !row.isActive,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={saving ? () => {} : onClose}
      title="Registrar pago"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="register-payment" disabled={!valid || saving}>
            {saving ? 'Guardando' : 'Confirmar pago'}
          </Button>
        </div>
      }
    >
      {options === null ? (
        <Skeleton variant="rect" h="140px" />
      ) : (
        <form id="register-payment" onSubmit={submit} className="space-y-4">
          <div className="rounded-card border border-line bg-surface-2 px-4 py-3">
            <p className="text-label text-soft">{row.tenantName}</p>
            <p className="font-display text-title font-extrabold text-main tabular-nums">
              {amount !== '' && !amountError ? bs(amountBs) : '-'}
            </p>
            <p className="text-body text-soft">{selected ? periodLabel(selected) : '-'}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Mes" value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
              {options.map((p) => {
                const owed = row.unpaid.some((u) => periodKey(u) === periodKey(p));
                return <option key={periodKey(p)} value={periodKey(p)}>{periodLabel(p)}{owed ? ' (debe)' : ''}</option>;
              })}
            </Select>
            <Input
              label="Monto (Bs)"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              error={amountError}
            />
          </div>
          <Input
            label="Nota"
            placeholder="Transferencia, QR, efectivo"
            maxLength={255}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {!row.isActive && <p className="text-label font-medium text-main">Se reactiva el servicio.</p>}
        </form>
      )}
    </Modal>
  );
}
