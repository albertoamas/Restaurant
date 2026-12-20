import type { ReactNode } from 'react';
import type { CashSessionDto } from '@pos/shared';
import { Modal } from '../ui/Modal';
import { RESULT_TEXT } from './CashSessionRow';
import { cashResult } from './cash-result';
import { cashClosedAt, cashDay, cashTime } from './cash-dates';
import { bs } from '../../utils/money';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-2">
      <dt className="w-40 shrink-0 text-body text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 text-body text-main tabular-nums">{children}</dd>
    </div>
  );
}

const money = (n: number | null) => (n === null ? '-' : bs(n));

/** Un cierre de caja en "etiqueta: valor": quién, cuánto se esperaba, cuánto se contó y el resultado. */
export function ClosingDetailModal({ session: s, onClose }: { session: CashSessionDto | null; onClose: () => void }) {
  if (!s) return null;
  const result = s.difference === null ? null : cashResult(s.difference);
  // Lo esperado es el inicial más lo cobrado en efectivo: la diferencia son las ventas.
  const cashSales = s.expectedAmount === null ? null : Math.round((s.expectedAmount - s.openingAmount) * 100) / 100;

  return (
    <Modal isOpen onClose={onClose} title={`Cierre del ${cashDay(s.openedAt)}`} size="md">
      <dl>
        <Field label="Abrió">{s.openedByName ? `${s.openedByName}, ` : ''}{cashTime(s.openedAt)}</Field>
        <Field label="Cerró">{s.closedByName ? `${s.closedByName}, ` : ''}{cashClosedAt(s)}</Field>
        <Field label="Monto inicial">{bs(s.openingAmount)}</Field>
        <Field label="Ventas en efectivo">{money(cashSales)}</Field>
        <Field label="Esperado">{money(s.expectedAmount)}</Field>
        <Field label="Contado"><span className="font-semibold">{money(s.closingAmount)}</span></Field>
        <Field label="Resultado">
          <span className={`font-semibold ${result ? RESULT_TEXT[result.tone] : ''}`}>{result?.label ?? '-'}</span>
        </Field>
        {s.notes && <Field label="Nota">{s.notes}</Field>}
      </dl>
    </Modal>
  );
}
