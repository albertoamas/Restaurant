import { useState, useEffect } from 'react';
import { OrderType } from '@pos/shared';
import type { CreateCustomerRequest } from '@pos/shared';
import { Modal } from '../ui/Modal';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/Button';
import { Amount } from '../ui/Amount';
import type { CustomerChoice } from './CustomerPickerDialog';
import { CustomerField, type CustomerShown } from './CustomerField';
import { useActiveRaffle } from '../../hooks/useActiveRaffle';
import { PaymentMethodSection, optionClass } from './PaymentMethodSection';
import { usePaymentSelection, type PaymentEntry } from './usePaymentSelection';
import { useCartStore } from '../../store/cart.store';

export type CustomerPayload = { customerId?: string; createCustomer?: CreateCustomerRequest } | null;
export type { PaymentEntry };

interface Props {
  isOpen: boolean;
  onClose: () => void;
  total: number;
  onConfirm: (payments: PaymentEntry[], customer: CustomerPayload, orderType: OrderType) => Promise<void>;
  onDeferPayment?: (customer: CustomerPayload, orderType: OrderType) => Promise<void>;
  allowCortesia?: boolean;
  /** Dónde se registra la venta; solo si el negocio tiene varias sucursales. */
  branchName?: string | null;
}

const ORDER_TYPES = [
  { value: OrderType.DINE_IN,  label: 'Local',       desc: 'Consumir en el local', icon: 'card' as const },
  { value: OrderType.TAKEOUT,  label: 'Para llevar', desc: 'El cliente retira',    icon: 'bag' as const },
  { value: OrderType.DELIVERY, label: 'Delivery',    desc: 'Entrega a domicilio',  icon: 'map' as const },
];

function StepHeader({ n, label, done }: { n: number; label: string; done: boolean }) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <span
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-label font-bold transition-colors ${
          done ? 'bg-success-solid text-white' : 'bg-surface-2 border border-line text-soft'
        }`}
        aria-hidden="true"
      >
        {done ? <Icon name="check" size={14} strokeWidth={2.5} /> : n}
      </span>
      <h3 className="text-body font-semibold text-main">
        {label}
        {done && <span className="sr-only"> (listo)</span>}
      </h3>
    </div>
  );
}

/**
 * Cobro de un pedido nuevo en el POS, en una columna y en el orden en que se atiende: tipo,
 * cliente (opcional) y método de pago, pegado al botón Cobrar. Obligatorios: tipo y pago.
 */
export function PaymentModal({ isOpen, onClose, total, onConfirm, onDeferPayment, allowCortesia = false, branchName }: Props) {
  const { setOrderType } = useCartStore();
  const payment = usePaymentSelection(total);

  const [selectedType, setSelectedType] = useState<OrderType | null>(null);
  const [customerValue, setCustomerValue] = useState<CustomerPayload>(null);
  const [customerShown, setCustomerShown] = useState<CustomerShown | null>(null);
  const [loading, setLoading] = useState(false);
  const raffleActive = useActiveRaffle(isOpen);

  const typeDone = selectedType !== null;
  const payDone  = payment.done;
  const canConfirm = typeDone && payDone && !loading;
  // Qué falta para confirmar, dicho en el botón (en vez de etiquetas grises aparte).
  const missing = !typeDone ? 'Elige el tipo de pedido'
    : !payDone ? (payment.splitMode ? 'Completa el pago dividido' : 'Elige el método de pago')
    : null;

  const resetState = () => {
    setSelectedType(null);
    setCustomerValue(null);
    setCustomerShown(null);
    payment.reset();
  };

  useEffect(() => {
    if (isOpen) resetState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleClose = () => { resetState(); onClose(); };

  const handlePickCustomer = (choice: CustomerChoice) => {
    setCustomerValue(choice.payload);
    setCustomerShown({ name: choice.name, detail: choice.detail });
  };

  const clearCustomer = () => {
    setCustomerValue(null);
    setCustomerShown(null);
  };

  const handleConfirm = async () => {
    if (!canConfirm || !selectedType) return;
    setOrderType(selectedType);
    setLoading(true);
    try {
      await onConfirm(payment.payments(), customerValue, selectedType);
      resetState();
    } catch {
      // onConfirm already shows the error toast; just stop loading
    } finally {
      setLoading(false);
    }
  };

  const handleDefer = async () => {
    if (!onDeferPayment || !selectedType) return;
    if (!typeDone) return;
    setOrderType(selectedType);
    setLoading(true);
    try {
      await onDeferPayment(customerValue, selectedType);
      resetState();
    } catch {
      // onDeferPayment ya mostró el error; se conserva lo elegido para reintentar
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Nuevo pedido"
      size="xl"
      footer={
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 text-label font-semibold text-soft">
              Total
              {branchName && <span className="block truncate text-caption font-medium">En {branchName}</span>}
            </span>
            <Amount value={total} className="text-main" />
          </div>
          <div className={`grid gap-2 ${onDeferPayment ? 'sm:grid-cols-[1fr_auto]' : ''}`}>
            <Button variant="success" size="xl" emphasis fullWidth onClick={handleConfirm} disabled={!canConfirm} loading={loading}>
              {loading ? 'Procesando' : missing ?? 'Cobrar'}
            </Button>
            {onDeferPayment && (
              <Button variant="warning" size="xl" onClick={handleDefer} disabled={!typeDone || loading}>
                <Icon name="clock" size={18} />
                Cobrar después
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <section>
          <StepHeader n={1} label="Tipo de pedido" done={typeDone} />
          <div role="radiogroup" aria-label="Tipo de pedido" className="grid grid-cols-3 gap-2">
            {ORDER_TYPES.map((t) => (
              <button
                key={t.value}
                role="radio"
                aria-checked={selectedType === t.value}
                onClick={() => setSelectedType(t.value)}
                className={`${optionClass(selectedType === t.value)} min-h-18 py-3 px-2`}
              >
                <Icon name={t.icon} size={22} />
                <span className="text-label font-semibold leading-tight">{t.label}</span>
                <span className="text-caption opacity-80 leading-tight hidden sm:block">{t.desc}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="border-t border-line pt-5" aria-label="Cliente">
          <h3 className="mb-2 flex items-baseline gap-1.5 text-body font-semibold text-main">
            Cliente <span className="text-label font-medium text-muted">opcional</span>
          </h3>
          <CustomerField value={customerShown} onPick={handlePickCustomer} onClear={clearCustomer} raffleHint={raffleActive} />
        </section>

        <section className="border-t border-line pt-5">
          <StepHeader n={2} label="Método de pago" done={payDone} />
          <PaymentMethodSection selection={payment} allowCortesia={allowCortesia} />
        </section>
      </div>
    </Modal>
  );
}
