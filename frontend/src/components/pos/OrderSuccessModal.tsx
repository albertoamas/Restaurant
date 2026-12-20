import { OrderStatus } from '@pos/shared';
import type { OrderDto } from '@pos/shared';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Stamp } from '../ui/Stamp';
import { printReceipt } from '../../utils/print';
import { orderTypeLabels } from '../../utils/order';
import { useReceiptSettings } from '../../hooks/useReceiptSettings';
import { bs } from '../../utils/money';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  order: OrderDto;
  title?: string;
}

/** Confirmación tras cobrar (o registrar un pago). La acción principal es seguir vendiendo. */
export function OrderSuccessModal({ isOpen, onClose, order, title = 'Pedido creado' }: Props) {
  const receiptSettings = useReceiptSettings();
  const handlePrintReceipt = () => printReceipt(order, receiptSettings);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <div className="flex flex-col-reverse sm:flex-row gap-2">
          {order.isPaid && (
            <Button variant="secondary" fullWidth onClick={handlePrintReceipt}>
              <Icon name="print" size={18} />
              Imprimir recibo
            </Button>
          )}
          <Button fullWidth onClick={onClose}>Nuevo pedido</Button>
        </div>
      }
    >
      <div className="flex flex-col items-center text-center py-2">
        <div className="mb-4 animate-in">
          <Stamp tone={order.isPaid ? 'success' : 'warning'} size="lg">{order.isPaid ? 'Cobrado' : 'Sin cobrar'}</Stamp>
        </div>

        <p className="text-label text-soft">
          Pedido <span className="font-semibold text-main">#{order.orderNumber}</span>, {orderTypeLabels[order.type]}
        </p>
        <p className="text-display font-extrabold text-main font-display mt-1">
          {bs(Number(order.total))}
        </p>
        {/* Al momento el pedido nace entregado: no va a ninguna cocina. */}
        {order.status === OrderStatus.PENDING && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-label text-soft">
            <Icon name="flame" size={15} className="text-muted" />
            Comanda enviada a cocina
          </p>
        )}
      </div>
    </Modal>
  );
}
