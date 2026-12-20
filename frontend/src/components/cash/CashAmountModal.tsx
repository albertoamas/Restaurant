import { useState, useEffect, useId } from 'react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { cashResult } from './cash-result';
import { RESULT_TEXT } from './CashSessionRow';
import { bs } from '../../utils/money';

interface Breakdown {
  openingAmount: number;
  cashSales: number;
  expectedAmount: number;
}

interface CashAmountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (amount: number, notes?: string) => Promise<void>;
  title: string;
  amountLabel: string;
  confirmLabel: string;
  /** Cierre: inicial + ventas = esperado, y el resultado en vivo al escribir el conteo. */
  breakdown?: Breakdown;
  /** Apertura: atajo para repetir un monto conocido (el inicial del último turno). */
  suggestion?: { amount: number; note: string };
}

function Row({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex gap-3 py-1.5">
      <dt className="w-40 shrink-0 text-body text-muted">{label}</dt>
      <dd className={`text-body tabular-nums ${strong ? 'font-semibold text-main' : 'text-main'}`}>{bs(value)}</dd>
    </div>
  );
}

/**
 * Abrir o cerrar caja. El monto empieza vacío a propósito: al cerrar hay que contar el cajón,
 * no confirmar el esperado (prellenarlo escondía los faltantes).
 */
export function CashAmountModal({
  isOpen, onClose, onConfirm, title, amountLabel, confirmLabel, breakdown, suggestion,
}: CashAmountModalProps) {
  const formId = useId();
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAmount('');
      setNotes('');
    }
  }, [isOpen]);

  const counted = parseFloat(amount);
  const hasAmount = amount !== '' && !isNaN(counted) && counted >= 0;
  const result = breakdown && hasAmount ? cashResult(counted - breakdown.expectedAmount, true) : null;

  const handleSubmit = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (!hasAmount) return;
    setLoading(true);
    try {
      await onConfirm(counted, notes.trim() || undefined);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>Cancelar</Button>
          <Button type="submit" form={formId} loading={loading} disabled={!hasAmount}>{confirmLabel}</Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-5">
        {breakdown && (
          <dl>
            <Row label="Monto inicial" value={breakdown.openingAmount} />
            <Row label="Ventas en efectivo" value={breakdown.cashSales} />
            <Row label="Esperado" value={breakdown.expectedAmount} strong />
          </dl>
        )}

        <div>
          <Input
            label={amountLabel}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            required
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            leftAddon="Bs"
            inputSize="lg"
          />
          {result && (
            <p className={`mt-2 text-body font-semibold tabular-nums ${RESULT_TEXT[result.tone]}`} aria-live="polite">
              {result.label}
            </p>
          )}
          {suggestion && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setAmount(suggestion.amount.toFixed(2))}>
                Usar {bs(suggestion.amount)}
              </Button>
              <span className="text-label text-muted">{suggestion.note}</span>
            </div>
          )}
        </div>

        <Input
          label="Nota (opcional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}
