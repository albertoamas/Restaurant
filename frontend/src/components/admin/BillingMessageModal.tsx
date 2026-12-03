import { useState } from 'react';
import toast from 'react-hot-toast';
import type { BillingPeriod, TenantBillingDto, TenantPaymentDto } from '@pos/shared';
import { buttonClasses, Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Input, Select } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Notice } from '../ui/Notice';
import { SegmentedControl } from '../ui/SegmentedControl';
import {
  BILLING_MESSAGE_LABELS, buildBillingMessage, dueDateOf, greetingName, messageDeadline, messagePeriod,
  periodLabel, whatsappUrl, type BillingMessageType,
} from '../../utils/billing-messages';
import { toBoliviaDateString } from '../../utils/timezone';

const TYPES = Object.keys(BILLING_MESSAGE_LABELS) as BillingMessageType[];

/** Nombres cortos para elegir el mensaje de un vistazo. */
const SHORT_LABELS: Record<BillingMessageType, string> = {
  RECORDATORIO:     'Recordatorio',
  AVISO_SUSPENSION: 'Aviso',
  SUSPENDIDO:       'Suspendido',
  RENOVACION:       'Pago recibido',
};

const periodKey = (p: BillingPeriod) => `${p.year}-${p.month}`;

/** `*texto*` como negrita, igual que lo muestra WhatsApp. */
function renderWhatsapp(text: string) {
  return text.split(/(\*[^*\n]+\*)/g).map((part, i) =>
    part.length > 2 && part.startsWith('*') && part.endsWith('*')
      ? <strong key={i}>{part.slice(1, -1)}</strong>
      : part,
  );
}

/**
 * Vista previa del mensaje antes de abrir WhatsApp: se elige cuál de los cuatro enviar (arranca en
 * el que corresponde) y se ve tal cual sale. El texto no se edita a propósito: así sale siempre
 * igual y sin errores.
 */
export function BillingMessageModal({ row, initialType, payment, onClose, onNeedWhatsapp, onSent }: {
  row: TenantBillingDto;
  initialType: BillingMessageType;
  /** Pago a confirmar en la renovación (el recién registrado). */
  payment?: TenantPaymentDto;
  onClose: () => void;
  /** Sin WhatsApp: lleva a los datos de cobro para cargarlo. */
  onNeedWhatsapp?: () => void;
  /** Se abrió en WhatsApp o se copió: queda anotado en el historial de la ficha. */
  onSent?: (type: BillingMessageType, period: BillingPeriod | undefined) => void;
}) {
  const [type, setType] = useState<BillingMessageType>(initialType);
  // Recordatorio y aviso hablan de un mes: por defecto el más antiguo que debe.
  const periods = row.unpaid;
  const [periodId, setPeriodId] = useState(periods[0] ? periodKey(periods[0]) : '');
  const period = periods.find((p) => periodKey(p) === periodId);
  const hasDeadline = type === 'RECORDATORIO' || type === 'AVISO_SUSPENSION';
  const choosesPeriod = hasDeadline && periods.length > 1;

  // La fecha límite se propone sola (la del mes, o un plazo nuevo si ya pasó) y se puede cambiar.
  const today = toBoliviaDateString(new Date());
  const deadlinePeriod = period ?? periods[0];
  // Lo que el admin escribe vale para el mes en que lo escribió; al cambiar de mes vuelve la propuesta.
  const [edited, setEdited] = useState<{ period: string; date: string } | null>(null);
  const deadlineKey = deadlinePeriod ? periodKey(deadlinePeriod) : '';
  const deadline = edited?.period === deadlineKey
    ? edited.date
    : deadlinePeriod ? messageDeadline(deadlinePeriod, row.dueDay, today) : '';
  const setDeadline = (date: string) => setEdited({ period: deadlineKey, date });
  const monthDuePassed = !!deadlinePeriod && dueDateOf(deadlinePeriod, row.dueDay) < today;
  const deadlineError = hasDeadline && deadline !== '' && deadline < today ? 'La fecha límite ya pasó' : undefined;

  const text = buildBillingMessage({ type, billing: row, period, payment, deadline: hasDeadline && deadline ? deadline : undefined });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Mensaje copiado');
      onSent?.(type, messagePeriod(type, row, period, payment));
    } catch {
      toast.error('No se pudo copiar. Selecciona el texto y cópialo a mano.');
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Mensaje a ${greetingName(row)}`}
      size="lg"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={copy}>
            <Icon name="document" size={16} />
            Copiar
          </Button>
          {row.whatsapp && !deadlineError ? (
            <a
              href={whatsappUrl(row.whatsapp, text)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => { onSent?.(type, messagePeriod(type, row, period, payment)); onClose(); }}
              className={buttonClasses({ variant: 'success' })}
            >
              <Icon name="chat" size={16} />
              Abrir WhatsApp
            </a>
          ) : !row.whatsapp && onNeedWhatsapp ? (
            <Button variant="success" onClick={onNeedWhatsapp}>
              <Icon name="plus" size={16} />
              Agregar WhatsApp
            </Button>
          ) : (
            <Button variant="success" disabled>
              <Icon name="chat" size={16} />
              Abrir WhatsApp
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {!row.whatsapp && <Notice>Este negocio no tiene WhatsApp. Agrégalo, o copia el mensaje.</Notice>}

        <SegmentedControl
          label="Mensaje a enviar"
          size="sm"
          wrap
          fullWidth
          value={type}
          onChange={setType}
          options={TYPES.map((t) => ({ value: t, label: SHORT_LABELS[t] }))}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          {choosesPeriod && (
            <Select label="Mes" value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
              {periods.map((p) => <option key={periodKey(p)} value={periodKey(p)}>{periodLabel(p)}</option>)}
            </Select>
          )}
          {hasDeadline && deadlinePeriod && (
            <Input
              label="Fecha límite"
              type="date"
              min={today}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              error={deadlineError}
              hint={deadlineError || !monthDuePassed ? undefined : 'Plazo nuevo: la del mes ya pasó'}
            />
          )}
        </div>

        {/* Como se verá en WhatsApp: burbuja verde y los *asteriscos* ya en negrita. */}
        <div className="rounded-card bg-surface-2 p-3">
          <div className="ml-auto max-w-[92%] whitespace-pre-wrap break-words rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3.5 py-2.5 text-body text-[#111b21] shadow-sm dark:bg-[#005c4b] dark:text-[#e9edef]">
            {renderWhatsapp(text)}
          </div>
        </div>
      </div>
    </Modal>
  );
}
