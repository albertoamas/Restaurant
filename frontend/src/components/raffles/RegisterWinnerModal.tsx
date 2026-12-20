import { useId, useState } from 'react';
import type { RaffleTicketDto } from '@pos/shared';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { TONE } from '../ui/tone';
import { positionLabel } from '../../utils/raffle-utils';

interface Props {
  position:  number;
  prize?:    string;
  /** Los tickets del sorteo: al escribir el número se muestra de quién es antes de guardar. */
  tickets:   RaffleTicketDto[];
  loading:   boolean;
  onClose:   () => void;
  onConfirm: (ticketNumber: number) => void;
}

/** El sorteo se hace en el ánfora: se saca un ticket y aquí se escribe su número. */
export function RegisterWinnerModal({ position, prize, tickets, loading, onClose, onConfirm }: Props) {
  const formId = useId();
  const [value, setValue] = useState('');
  const ticketNumber = Number(value);
  const typed = value.trim() !== '' && Number.isInteger(ticketNumber) && ticketNumber >= 1;
  const ticket = typed ? tickets.find((t) => t.ticketNumber === ticketNumber) : undefined;
  const count = ticket ? tickets.filter((t) => t.customerId === ticket.customerId).length : 0;
  const firstName = ticket?.customer.name.trim().split(/\s+/)[0] ?? '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (ticket && !loading) onConfirm(ticketNumber);
  };

  return (
    <Modal
      isOpen
      onClose={loading ? () => {} : onClose}
      title={`Registrar el ${positionLabel(position)}`}
      size="sm"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Volver</Button>
          <Button type="submit" form={formId} loading={loading} disabled={!ticket}>
            {ticket ? `Registrar a ${firstName}` : 'Registrar ganador'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        {prize && <p className="text-body text-soft">Premio: <span className="font-semibold text-main">{prize}</span></p>}
        <Input
          label="Número del ticket que salió del ánfora"
          type="number"
          inputMode="numeric"
          min={1}
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          leftAddon="#"
        />
        <div aria-live="polite">
          {ticket ? (
            <div className={`rounded-control px-4 py-3 ${TONE.success.badge}`}>
              <p className="text-label">El ticket #{ticketNumber} es de</p>
              <p className="text-heading font-semibold text-main">{ticket.customer.name}</p>
              <p className="text-label">
                {[ticket.customer.phone, count === 1 ? '1 ticket en este sorteo' : `${count} tickets en este sorteo`].filter(Boolean).join('. ')}.
              </p>
            </div>
          ) : typed ? (
            <p className="rounded-control bg-surface-2 px-4 py-3 text-label text-soft">
              No hay un ticket #{ticketNumber} en este sorteo. Revisa el número de la tira.
            </p>
          ) : (
            <p className="text-caption text-muted">Saca un ticket del ánfora y escribe el número que dice.</p>
          )}
        </div>
      </form>
    </Modal>
  );
}
