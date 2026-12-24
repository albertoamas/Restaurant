import { useId, useState } from 'react';
import type { OrderDto } from '@pos/shared';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Textarea } from '../ui/Input';

const MIN_REASON_LENGTH = 3;

interface Props {
  order:     OrderDto;
  onClose:   () => void;
  onConfirm: (reason: string) => void;
}

/** Cancelar un pedido exige un motivo: queda registrado con el usuario y la fecha. */
export function CancelOrderModal({ order, onClose, onConfirm }: Props) {
  const formId = useId();
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= MIN_REASON_LENGTH;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (valid) onConfirm(reason.trim());
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Cancelar pedido #${order.orderNumber}`}
      size="sm"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Volver</Button>
          <Button type="submit" form={formId} variant="danger" disabled={!valid}>Cancelar pedido</Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        <p className="text-body text-soft">Esta acción no se puede deshacer.</p>
        <Textarea
          label="Motivo"
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={200}
          required
          hint="Queda registrado con tu usuario y la hora."
        />
      </form>
    </Modal>
  );
}
