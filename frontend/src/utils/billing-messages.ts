import type { BillingMessageType, BillingPeriod, TenantBillingDto, TenantPaymentDto } from '@pos/shared';
import { bs } from './money';
import { toBoliviaDateString } from './timezone';

/**
 * Mensajes de cobro de la mensualidad por WhatsApp. Las cuatro plantillas viven solo acá: el
 * texto sale siempre igual y con los datos del negocio, sin escribirlo a mano.
 * `*texto*` es negrita en WhatsApp.
 */

export type { BillingMessageType };

/** Días antes del vencimiento en que se manda el recordatorio: vence el 29, se recuerda el 20. */
export const REMINDER_DAYS_BEFORE = 9;

export const BILLING_MESSAGE_LABELS: Record<BillingMessageType, string> = {
  RECORDATORIO:     'Recordatorio de pago',
  AVISO_SUSPENSION: 'Aviso de suspensión',
  SUSPENDIDO:       'Servicio suspendido',
  RENOVACION:       'Renovación exitosa',
};

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const monthName = (month: number) => MONTHS[month - 1];

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Diciembre 2026". */
export const periodLabel = (p: BillingPeriod) => `${capitalize(monthName(p.month))} ${p.year}`;

/**
 * Varios meses en una línea: "Diciembre 2026", "Noviembre y Diciembre 2026",
 * "Octubre, Noviembre y Diciembre 2026", "Diciembre 2026 y Enero 2027".
 */
export function periodsLabel(periods: BillingPeriod[]): string {
  if (periods.length === 0) return '-';
  const sameYear = periods.every((p) => p.year === periods[0].year);
  const names = sameYear ? periods.map((p) => capitalize(monthName(p.month))) : periods.map(periodLabel);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
  return sameYear ? `${list} ${periods[0].year}` : list;
}

/** Día límite del mes: si el mes no tiene ese día (29 en febrero), el último del mes. */
export function dueDayOf(period: BillingPeriod, dueDay: number): number {
  const lastDay = new Date(Date.UTC(period.year, period.month, 0)).getUTCDate();
  return Math.min(dueDay, lastDay);
}

/** "29 de diciembre". */
export const dueDateLabel = (period: BillingPeriod, dueDay: number) =>
  `${dueDayOf(period, dueDay)} de ${monthName(period.month)}`;

/** Fecha límite de un mes como "YYYY-MM-DD". */
export const dueDateOf = (period: BillingPeriod, dueDay: number) =>
  `${period.year}-${String(period.month).padStart(2, '0')}-${String(dueDayOf(period, dueDay)).padStart(2, '0')}`;

/** "YYYY-MM-DD" como "29 de diciembre". */
export function dateLabel(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${day} de ${monthName(month)}`;
}

/** Días de gracia que se proponen cuando la fecha límite del mes ya pasó. */
export const GRACE_DAYS = 3;

/**
 * Fecha límite a escribir en el mensaje ("YYYY-MM-DD"). La del mes si todavía no pasó; si ya
 * pasó, un plazo nuevo de unos días: un aviso con una fecha vencida no se puede cumplir.
 */
export function messageDeadline(period: BillingPeriod, dueDay: number, today: string): string {
  const due = dueDateOf(period, dueDay);
  if (due >= today) return due;
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + GRACE_DAYS)).toISOString().slice(0, 10);
}

export interface BillingMessageInput {
  type: BillingMessageType;
  billing: TenantBillingDto;
  /** Mes del recordatorio o del aviso. */
  period?: BillingPeriod;
  /** Pago que se confirma (renovación). */
  payment?: TenantPaymentDto;
  /** Fecha límite "YYYY-MM-DD" del recordatorio o del aviso; por defecto `messageDeadline`. */
  deadline?: string;
}

/** El nombre con el que se saluda: el contacto de cobro o, si no hay, el negocio. */
export const greetingName = (b: TenantBillingDto) => b.contactName?.trim() || b.tenantName;

export function buildBillingMessage({ type, billing, period, payment, deadline }: BillingMessageInput): string {
  const cliente = greetingName(billing);
  const mesActual = period ?? billing.unpaid[0] ?? currentPeriod();
  const fechaLimite = dateLabel(deadline ?? messageDeadline(mesActual, billing.dueDay, toBoliviaDateString(new Date())));

  switch (type) {
    case 'RECORDATORIO':
      return [
        '💳 *YankoPOS | Recordatorio de pago*',
        '',
        `Estimado/a *${cliente}*, le recordamos el pago mensual de su sistema YankoPOS.`,
        '',
        `📅 *Periodo:* ${periodLabel(mesActual)}`,
        `💰 *Monto:* ${bs(billing.monthlyAmountBs)}`,
        `📌 *Fecha límite:* ${fechaLimite}`,
        '',
        'Por favor, envíenos su comprobante una vez realizado el pago.',
        '',
        '¡Gracias por confiar en *YankoSoft*!',
      ].join('\n');

    case 'AVISO_SUSPENSION':
      return [
        '⚠️ *YankoPOS | Aviso de suspensión*',
        '',
        `Estimado/a *${cliente}*, su mensualidad de *${monthName(mesActual.month)}* continúa pendiente.`,
        '',
        `💰 *Monto:* ${bs(billing.monthlyAmountBs)}`,
        `📌 *Fecha límite:* ${fechaLimite}`,
        '',
        'Le recordamos que, de no realizar el pago hasta la fecha indicada, su servicio será suspendido temporalmente.',
        '',
        '*YankoSoft | Soporte*',
      ].join('\n');

    case 'SUSPENDIDO': {
      // Solo lo vencido: el mes en curso todavía no vence y no es motivo de la suspensión.
      // Si se suspendió antes de que algo venza, habla de lo que debe.
      const meses = billing.overdue.length > 0 ? billing.overdue : billing.unpaid.length > 0 ? billing.unpaid : [mesActual];
      const saldo = billing.overdue.length > 0 ? billing.overdueBs
        : billing.unpaid.length > 0 ? billing.owedBs : billing.monthlyAmountBs;
      return [
        '🔴 *YankoPOS | Servicio suspendido*',
        '',
        `Estimado/a *${cliente}*, su servicio YankoPOS ha sido suspendido temporalmente por falta de pago.`,
        '',
        `📅 *Periodo:* ${periodsLabel(meses)}`,
        `💰 *Saldo pendiente:* ${bs(saldo)}`,
        '',
        'Para reactivar su sistema, realice el pago y envíenos el comprobante para su verificación.',
        '',
        '*YankoSoft | Soporte*',
      ].join('\n');
    }

    case 'RENOVACION': {
      const pago = payment ?? billing.lastPayment;
      const periodo = pago ? { year: pago.periodYear, month: pago.periodMonth } : mesActual;
      return [
        '✅ *YankoPOS | Renovación exitosa*',
        '',
        `Estimado/a *${cliente}*, le confirmamos que su pago ha sido recibido y su servicio *YankoPOS* ha sido renovado exitosamente.`,
        '',
        `📅 *Periodo:* ${periodLabel(periodo)}`,
        `💰 *Monto pagado:* ${bs(pago?.amountBs ?? billing.monthlyAmountBs)}`,
        '✅ *Estado:* Activo',
        '',
        '¡Gracias por seguir confiando en *YankoSoft*!',
      ].join('\n');
    }
  }
}

/**
 * El mensaje que corresponde hoy según el calendario del mes: recordatorio antes del
 * vencimiento, aviso el día que vence, y el de suspensión una vez suspendido. Con un mes ya
 * vencido y el negocio activo, lo que toca es suspender; si igual se abre un mensaje, el aviso.
 */
export function suggestedMessage(b: TenantBillingDto, today: string = toBoliviaDateString(new Date())): BillingMessageType {
  if (!b.isActive) return 'SUSPENDIDO';
  if (b.unpaid.length === 0) return 'RENOVACION';
  if (b.overdue.length > 0) return 'AVISO_SUSPENSION';
  return dueDateOf(b.unpaid[0], b.dueDay) === today ? 'AVISO_SUSPENSION' : 'RECORDATORIO';
}

/** Mes del que habla un mensaje, para anotarlo en el historial. */
export function messagePeriod(
  type: BillingMessageType, b: TenantBillingDto, period?: BillingPeriod, payment?: TenantPaymentDto,
): BillingPeriod | undefined {
  if (type === 'RENOVACION') {
    const p = payment ?? b.lastPayment;
    return p ? { year: p.periodYear, month: p.periodMonth } : undefined;
  }
  if (type === 'SUSPENDIDO') return b.overdue[0] ?? b.unpaid[0];
  return period ?? b.unpaid[0];
}

/**
 * Enlace que abre WhatsApp con el mensaje escrito; el admin solo toca Enviar. Va directo a
 * api.whatsapp.com: la redirección de wa.me corrompe los emojis de 4 bytes (💳 📅 💰 📌) y
 * llegaban como "?" en WhatsApp Desktop.
 */
export const whatsappUrl = (phone: string, text: string) =>
  `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;

/** "+591 71234567" para mostrar. */
export function formatWhatsapp(phone: string): string {
  return phone.startsWith('591') && phone.length === 11 ? `+591 ${phone.slice(3)}` : `+${phone}`;
}

function currentPeriod(): BillingPeriod {
  const [year, month] = toBoliviaDateString(new Date()).split('-').map(Number);
  return { year, month };
}
