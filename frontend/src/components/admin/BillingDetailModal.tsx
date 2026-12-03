import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import type {
  BillingMessageType, TenantBillingDto, TenantBillingMessageDto, TenantPaymentDto,
} from '@pos/shared';
import { adminApi } from '../../api/admin.api';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmModal } from '../ui/ConfirmModal';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { handleApiError } from '../../utils/api-error';
import { bs } from '../../utils/money';
import { toBoliviaDateString } from '../../utils/timezone';
import {
  BILLING_MESSAGE_LABELS, formatWhatsapp, monthName, periodLabel, periodsLabel,
} from '../../utils/billing-messages';
import { billingTimeline, type StepState, type TimelineStep } from '../../utils/billing-timeline';

/** "20 nov" a partir de "YYYY-MM-DD". */
function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${monthName(m).slice(0, 3)}`;
}

const shortIso = (iso: string) => shortDate(toBoliviaDateString(new Date(iso)));

const paymentLabel = (p: TenantPaymentDto) => periodLabel({ year: p.periodYear, month: p.periodMonth });

/** Estado del negocio en una palabra, igual que la lista. */
export function billingBadge(row: TenantBillingDto) {
  if (!row.isActive) return <Badge variant="error" dot>Suspendido</Badge>;
  if (row.status === 'VENCIDO') return <Badge variant="warning" dot>Vencido</Badge>;
  if (row.status === 'PENDIENTE') return <Badge variant="info" dot>Por vencer</Badge>;
  if (row.status === 'AL_DIA') return <Badge variant="success" dot>Al día</Badge>;
  return <Badge variant="neutral">Sin configurar</Badge>;
}

const STEP_STYLE: Record<StepState, { icon: 'check' | 'clock' | 'warning' | null; ring: string }> = {
  done:     { icon: 'check', ring: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' },
  today:    { icon: 'clock', ring: 'bg-primary-500/15 text-primary-700 dark:text-primary-400' },
  late:     { icon: 'warning', ring: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
  upcoming: { icon: null, ring: 'border border-line-strong text-muted' },
};

function stepNote(step: TimelineStep): string {
  if (step.key === 'suspend') {
    if (step.state === 'done') return step.sentAt ? `suspendido, aviso enviado ${shortIso(step.sentAt)}` : 'suspendido';
    return step.state === 'today' ? 'hoy' : step.state === 'late' ? 'pendiente' : '';
  }
  if (step.state === 'done') return `enviado ${shortIso(step.sentAt!)}`;
  if (step.state === 'today') return 'hoy';
  if (step.state === 'late') return 'no se envió';
  return '';
}

/**
 * Ficha de cobro de un negocio: en qué paso del mes está, qué toca hacer, cuánto debe, y su
 * historial de pagos y mensajes. Las acciones las resuelve la lista (abren sus modales encima).
 */
export function BillingDetailModal({ row, refreshKey, sessionMessages, onClose, onMessage, onPay, onSuspend, onConfig, onRowChange }: {
  row: TenantBillingDto;
  /** Cambia después de un pago: vuelve a pedir el historial. */
  refreshKey: number;
  /** Mensajes anotados en esta sesión, para marcarlos sin volver a pedir el historial. */
  sessionMessages: TenantBillingMessageDto[];
  onClose: () => void;
  onMessage: (type: BillingMessageType, payment?: TenantPaymentDto) => void;
  onPay: () => void;
  onSuspend: () => void;
  onConfig: () => void;
  onRowChange: (row: TenantBillingDto) => void;
}) {
  const [payments, setPayments] = useState<TenantPaymentDto[] | null>(null);
  const [fetched, setFetched] = useState<TenantBillingMessageDto[]>([]);
  const [deleting, setDeleting] = useState<TenantPaymentDto | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    adminApi.getBillingHistory(row.tenantId)
      .then((h) => { if (alive) { setPayments(h.payments); setFetched(h.messages); } })
      .catch((err) => { if (alive) { setPayments([]); handleApiError(err, 'No se pudo cargar el historial'); } });
    return () => { alive = false; };
  }, [row.tenantId, refreshKey]);

  const seen = new Set(fetched.map((m) => m.id));
  const messages = [...sessionMessages.filter((m) => !seen.has(m.id)), ...fetched]
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt));

  const today = toBoliviaDateString(new Date());
  const timeline = row.configured ? billingTimeline(row, messages, today) : null;

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      onRowChange(await adminApi.deletePayment(row.tenantId, deleting.id));
      setPayments((prev) => (prev ?? []).filter((p) => p.id !== deleting.id));
      setDeleting(null);
      toast.success('Pago eliminado');
    } catch (err) {
      handleApiError(err, 'No se pudo eliminar el pago');
    } finally {
      setBusy(false);
    }
  };

  const pending = row.unpaid.filter((u) => !row.overdue.some((o) => o.year === u.year && o.month === u.month));

  return (
    <Modal isOpen onClose={onClose} title={row.tenantName} size="lg">
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Avatar name={row.tenantName} size="lg" square tone={row.isActive ? 'brand' : 'muted'} />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              {billingBadge(row)}
              <span className="text-body text-soft tabular-nums">{bs(row.monthlyAmountBs)} al mes</span>
            </p>
            <p className="truncate text-label text-muted">
              {row.contactName ?? row.tenantName}{row.whatsapp ? `, ${formatWhatsapp(row.whatsapp)}` : ', sin WhatsApp'}
            </p>
          </div>
        </div>

        {!timeline ? (
          <div className="rounded-card border border-line px-4 py-3">
            <p className="text-body text-soft">Sin datos de cobro todavía.</p>
            <Button size="sm" className="mt-2" onClick={onConfig}>Configurar</Button>
          </div>
        ) : (
          <>
            <section>
              <h3 className="mb-2 text-label font-semibold text-soft">
                {periodLabel(timeline.period)}{timeline.ahead ? ' (próximo)' : ''}
              </h3>
              <ol className="space-y-2.5">
                {timeline.steps.map((step) => {
                  const style = STEP_STYLE[step.state];
                  return (
                    <li key={step.key} className="flex items-center gap-3">
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${style.ring}`}>
                        {style.icon && <Icon name={style.icon} size={13} strokeWidth={2.5} />}
                      </span>
                      <span className="w-14 shrink-0 text-label tabular-nums text-soft">{shortDate(step.date)}</span>
                      <span className={`flex-1 text-body ${step.state === 'upcoming' ? 'text-soft' : 'font-medium text-main'}`}>{step.label}</span>
                      <span className={`text-caption ${step.state === 'late' ? 'text-amber-800 dark:text-amber-300' : 'text-muted'}`}>
                        {stepNote(step)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </section>

            <NextStepBox
              timeline={timeline}
              row={row}
              onMessage={onMessage}
              onPay={onPay}
              onSuspend={onSuspend}
            />

            {row.unpaid.length > 0 && (
              <p className="text-body text-soft">
                {row.overdue.length > 0 && <>Debe <span className="font-semibold text-main">{periodsLabel(row.overdue)}</span>, vencido: <span className="font-semibold text-main tabular-nums">{bs(row.overdueBs)}</span>. </>}
                {pending.length > 0 && <>{periodsLabel(pending)} por vencer: {bs(pending.length * row.monthlyAmountBs)}.</>}
              </p>
            )}
          </>
        )}

        <section>
          <h3 className="mb-2 text-label font-semibold text-soft">Pagos</h3>
          {payments === null ? (
            <Skeleton variant="rect" h="64px" />
          ) : payments.length === 0 ? (
            <p className="text-label text-muted">Todavía no hay pagos.</p>
          ) : (
            <ul className="overflow-hidden rounded-card border border-line divide-y divide-line">
              {payments.slice(0, 12).map((p) => (
                <li key={p.id} className="flex items-center gap-2 px-3 py-2">
                  <span className="flex-1 text-body text-main">{paymentLabel(p)}</span>
                  <span className="text-label tabular-nums text-soft">{bs(p.amountBs)}</span>
                  <span className="w-14 text-right text-caption text-muted" title={p.note ?? undefined}>{shortIso(p.paidAt)}</span>
                  <button
                    type="button"
                    onClick={() => onMessage('RENOVACION', p)}
                    aria-label={`Enviar confirmación de ${paymentLabel(p)}`}
                    title="Enviar confirmación"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-main"
                  >
                    <Icon name="chat" size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(p)}
                    aria-label={`Eliminar el pago de ${paymentLabel(p)}`}
                    title="Eliminar"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-red-500/10 hover:text-red-700 dark:hover:text-red-400"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className="mb-2 text-label font-semibold text-soft">Mensajes</h3>
          {payments === null ? (
            <Skeleton variant="rect" h="48px" />
          ) : messages.length === 0 ? (
            <p className="text-label text-muted">Todavía no se envió ninguno.</p>
          ) : (
            <ul className="space-y-1.5">
              {messages.slice(0, 8).map((m) => (
                <li key={m.id} className="flex items-center gap-3 text-body">
                  <span className="w-14 shrink-0 text-label tabular-nums text-soft">{shortIso(m.sentAt)}</span>
                  <span className="flex-1 text-main">{BILLING_MESSAGE_LABELS[m.type]}</span>
                  {m.periodYear && m.periodMonth && (
                    <span className="text-caption text-muted">{periodLabel({ year: m.periodYear, month: m.periodMonth })}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-caption text-muted">Se anota al abrir WhatsApp o copiar el mensaje.</p>
        </section>

        {row.configured && (
          <section className="flex items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-label text-soft">
              Vence el día {row.dueDay}. {row.customAmountBs !== null ? 'Precio especial.' : 'Precio del plan.'}
              {row.start && ` Se cobra desde ${periodLabel(row.start)}.`}
            </p>
            <Button size="sm" variant="ghost" onClick={onConfig}>
              <Icon name="edit" size={14} /> Editar
            </Button>
          </section>
        )}
      </div>

      <ConfirmModal
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={busy}
        variant="danger"
        title="Eliminar pago"
        message={deleting ? `${paymentLabel(deleting)} por ${bs(deleting.amountBs)} vuelve a figurar como adeudado.` : ''}
        confirmLabel="Eliminar"
        cancelLabel="Volver"
      />
    </Modal>
  );
}

function NextStepBox({ timeline, row, onMessage, onPay, onSuspend }: {
  timeline: ReturnType<typeof billingTimeline>;
  row: TenantBillingDto;
  onMessage: (type: BillingMessageType) => void;
  onPay: () => void;
  onSuspend: () => void;
}) {
  const { next } = timeline;
  let text: string;
  let primary: React.ReactNode;

  if (next.kind === 'suspend') {
    text = `Venció el ${shortDate(timeline.steps[1].date)} y no pagó: toca suspender.`;
    primary = <Button size="sm" variant="danger" onClick={onSuspend}><Icon name="ban" size={14} /> Suspender</Button>;
  } else if (next.kind === 'await-payment') {
    text = 'Suspendido y avisado. Al registrar su pago se reactiva.';
    primary = null;
  } else {
    const label = BILLING_MESSAGE_LABELS[next.type].toLowerCase();
    text = next.now ? `Hoy toca: ${label}.` : `Próximo: ${label}, el ${shortDate(next.date)}.`;
    primary = (
      <Button size="sm" variant={next.now ? 'success' : 'secondary'} onClick={() => onMessage(next.type)}>
        <Icon name="chat" size={14} /> WhatsApp
      </Button>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-card px-4 py-3 ${
      next.kind === 'suspend' ? 'bg-red-500/8' : next.kind === 'message' && next.now ? 'bg-primary-500/8' : 'bg-surface-2'
    }`}>
      <p className="min-w-0 flex-1 text-body font-medium text-main">{text}</p>
      <div className="flex gap-2">
        {primary}
        {row.unpaid.length > 0 || !timeline.ahead ? (
          <Button size="sm" variant="secondary" onClick={onPay}><Icon name="check" size={14} /> Pagó</Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={onPay}>Adelantar pago</Button>
        )}
      </div>
    </div>
  );
}
