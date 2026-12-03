import type { BillingMessageType, BillingPeriod, TenantBillingDto, TenantBillingMessageDto } from '@pos/shared';
import { REMINDER_DAYS_BEFORE, dueDateOf } from './billing-messages';

/**
 * Calendario de cobro de un mes, como lo trabaja el admin (se paga mes vencido):
 *   día 20  recordatorio      (9 días antes del vencimiento)
 *   día 29  aviso de suspensión, el día que vence
 *   día 30  suspender si no pagó
 * Fechas "YYYY-MM-DD" en hora Bolivia.
 */

export type StepState = 'done' | 'today' | 'late' | 'upcoming';

export interface TimelineStep {
  key: 'reminder' | 'notice' | 'suspend';
  date: string;
  label: string;
  state: StepState;
  /** Cuándo se abrió el mensaje de este paso (o el de suspensión, en el último). */
  sentAt?: string;
}

export type NextStep =
  | { kind: 'message'; type: BillingMessageType; date: string; now: boolean }
  | { kind: 'suspend' }
  | { kind: 'await-payment' };

export interface BillingTimeline {
  period: BillingPeriod;
  /** El mes ya está pagado (el negocio está al día y se muestra el mes que viene). */
  ahead: boolean;
  steps: TimelineStep[];
  next: NextStep;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const nextPeriod = (p: BillingPeriod): BillingPeriod =>
  p.month === 12 ? { year: p.year + 1, month: 1 } : { year: p.year, month: p.month + 1 };

const cmp = (a: BillingPeriod, b: BillingPeriod) => a.year - b.year || a.month - b.month;

/** El mes que importa hoy: el vencido más antiguo, el que se debe, o (al día) el que viene. */
function focusPeriod(b: TenantBillingDto, today: string): { period: BillingPeriod; ahead: boolean } {
  if (b.overdue[0]) return { period: b.overdue[0], ahead: false };
  if (b.unpaid[0]) return { period: b.unpaid[0], ahead: false };
  const [year, month] = today.split('-').map(Number);
  let p = nextPeriod({ year, month });
  if (b.start && cmp(b.start, p) > 0) p = b.start;
  const last = b.lastPayment && { year: b.lastPayment.periodYear, month: b.lastPayment.periodMonth };
  if (last && cmp(last, p) >= 0) p = nextPeriod(last);
  return { period: p, ahead: true };
}

function sentFor(messages: TenantBillingMessageDto[], type: BillingMessageType, p: BillingPeriod) {
  // Los mensajes llegan del más nuevo al más viejo: el primero que coincide es el último enviado.
  return messages.find((m) => m.type === type && m.periodYear === p.year && m.periodMonth === p.month)?.sentAt;
}

export function billingTimeline(
  b: TenantBillingDto, messages: TenantBillingMessageDto[], today: string,
): BillingTimeline {
  const { period, ahead } = focusPeriod(b, today);
  const due = dueDateOf(period, b.dueDay);
  const stateOf = (date: string, done: boolean): StepState =>
    done ? 'done' : date === today ? 'today' : date < today ? 'late' : 'upcoming';

  const reminderAt = sentFor(messages, 'RECORDATORIO', period);
  const noticeAt = sentFor(messages, 'AVISO_SUSPENSION', period);
  const suspendedAt = sentFor(messages, 'SUSPENDIDO', period);
  const reminderDate = addDays(due, -REMINDER_DAYS_BEFORE);
  const suspendDate = addDays(due, 1);

  const steps: TimelineStep[] = [
    { key: 'reminder', date: reminderDate, label: 'Recordatorio', state: stateOf(reminderDate, !!reminderAt), sentAt: reminderAt },
    { key: 'notice', date: due, label: 'Aviso, vence', state: stateOf(due, !!noticeAt), sentAt: noticeAt },
    {
      key: 'suspend', date: suspendDate, label: 'Suspender si no pagó',
      state: stateOf(suspendDate, !b.isActive), sentAt: suspendedAt,
    },
  ];

  let next: NextStep;
  if (!b.isActive) {
    next = suspendedAt ? { kind: 'await-payment' } : { kind: 'message', type: 'SUSPENDIDO', date: today, now: true };
  } else if (b.overdue.length > 0) {
    next = { kind: 'suspend' };
  } else {
    // Lo más reciente que ya tocaba y falta; si no hay, lo próximo del calendario.
    const messageSteps = [
      { step: steps[1], type: 'AVISO_SUSPENSION' as const },
      { step: steps[0], type: 'RECORDATORIO' as const },
    ];
    const due_ = messageSteps.find(({ step }) => step.state === 'today' || step.state === 'late');
    const upcoming = [...messageSteps].reverse().find(({ step }) => step.state === 'upcoming');
    const pick = due_ ?? upcoming ?? messageSteps[0];
    next = { kind: 'message', type: pick.type, date: pick.step.date, now: pick.step.state !== 'upcoming' };
  }

  return { period, ahead, steps, next };
}
