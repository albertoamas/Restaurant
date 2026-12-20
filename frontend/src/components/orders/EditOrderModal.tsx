import { useState } from 'react';
import { OrderType, PaymentMethod } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/Icon';
import { Textarea } from '../ui/Input';
import { CustomerField } from '../pos/CustomerField';
import type { CustomerChoice } from '../pos/CustomerPickerDialog';
import { PAYMENT_METHODS, optionClass } from '../pos/PaymentMethodSection';
import { orderTypeLabels } from '../../utils/order';
import { ordersApi } from '../../api/orders.api';
import { handleApiError } from '../../utils/api-error';
import toast from 'react-hot-toast';

interface Props {
  onClose: () => void;
  order: OrderDto;
  onSaved: (order: OrderDto) => void;
}


const ORDER_TYPES: { value: OrderType; icon: IconName }[] = [
  { value: OrderType.DINE_IN,  icon: 'card' },
  { value: OrderType.TAKEOUT,  icon: 'bag' },
  { value: OrderType.DELIVERY, icon: 'map' },
];

/** Cortesía no se ofrece al editar: cambiaría el total cobrado. */
const EDITABLE_METHODS = PAYMENT_METHODS.filter((m) => m.value !== PaymentMethod.CORTESIA);

/** Editar tipo, nota, cliente y método de pago de un pedido. Se monta al abrir. */
export function EditOrderModal({ onClose, order, onSaved }: Props) {
  const [selectedType,    setSelectedType]    = useState<OrderType>(order.type);
  const [notes,           setNotes]           = useState(order.notes ?? '');
  // 'keep': el cliente que ya tenía (o ninguno); 'clear': quitarlo al guardar; si no, el elegido.
  const [customer, setCustomer] = useState<'keep' | 'clear' | CustomerChoice>('keep');
  const [selectedMethod,  setSelectedMethod]  = useState<PaymentMethod | null>(
    order.isPaid && order.payments.length === 1 ? order.payments[0].method : null,
  );
  const [loading, setLoading] = useState(false);

  const canEditPayment = order.isPaid && order.payments.length === 1;


  const shown = customer === 'clear' ? null
    : customer === 'keep'
      ? (order.customer ? { name: order.customer.name, detail: order.customer.phone ?? 'Sin teléfono' } : null)
      : { name: customer.name, detail: customer.detail };

  // Solo viaja lo que cambió: null quita el cliente (y el servidor retira sus tickets de sorteo).
  const customerChange = customer === 'keep' ? {}
    : customer === 'clear' ? (order.customer ? { customerId: null } : {})
    : customer.payload;

  const handleSave = async () => {
    setLoading(true);
    try {
      const saved = await ordersApi.update(order.id, {
        type:  selectedType,
        notes: notes.trim() || null,
        ...customerChange,
        ...(canEditPayment && selectedMethod ? { paymentMethod: selectedMethod } : {}),
      });
      toast.success('Pedido actualizado');
      onSaved(saved);
    } catch (err) {
      handleApiError(err, 'Error al actualizar pedido');
    } finally {
      setLoading(false);
    }
  };

  const sectionTitle = 'text-label font-semibold text-soft mb-2';

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Editar pedido #${order.orderNumber}`}
      size="md"
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" fullWidth onClick={onClose} disabled={loading}>Cancelar</Button>
          <Button fullWidth onClick={handleSave} loading={loading}>
            {loading ? 'Guardando' : 'Guardar cambios'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <p className={sectionTitle}>Tipo de pedido</p>
          <div role="radiogroup" aria-label="Tipo de pedido" className="grid grid-cols-3 gap-2">
            {ORDER_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={selectedType === t.value}
                onClick={() => setSelectedType(t.value)}
                className={`${optionClass(selectedType === t.value)} min-h-18 py-3 px-2`}
              >
                <Icon name={t.icon} size={20} strokeWidth={1.75} />
                <span className="text-label font-semibold">{orderTypeLabels[t.value]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Solo con un único pago: cambiar el método de un pago dividido no tiene un sentido claro. */}
        {canEditPayment && (
          <div>
            <p className={sectionTitle}>Método de pago</p>
            <div role="radiogroup" aria-label="Método de pago" className="grid grid-cols-3 gap-2">
              {EDITABLE_METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={selectedMethod === m.value}
                  onClick={() => setSelectedMethod(m.value)}
                  className={`${optionClass(selectedMethod === m.value)} min-h-18 py-3 px-2`}
                >
                  <Icon name={m.icon} size={20} strokeWidth={1.75} />
                  <span className="text-label font-semibold">{m.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className={sectionTitle}>Cliente</p>

          <CustomerField value={shown} onPick={setCustomer} onClear={() => setCustomer('clear')} />
        </div>

        <Textarea
          label="Nota"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Sin especificaciones"
        />
      </div>
    </Modal>
  );
}
