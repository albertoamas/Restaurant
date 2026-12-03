import { BillingPeriod, TenantBillingStatus } from '@pos/shared';

/**
 * Calendario de la mensualidad: qué meses debe un negocio y cuáles ya vencieron. Funciones
 * puras sobre fechas "YYYY-MM-DD" en hora Bolivia, para no depender de la zona del servidor.
 */

export function daysInMonth(year: number, month: number): number {
  // Día 0 del mes siguiente = último día de `month`. En UTC para no depender de la zona.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Fecha límite de un mes como "YYYY-MM-DD". Si el mes no tiene ese día (29 en un febrero de
 * 28 días, 31 en abril), vence el último día del mes.
 */
export function dueDateOf(period: BillingPeriod, dueDay: number): string {
  const day = Math.min(dueDay, daysInMonth(period.year, period.month));
  return `${period.year}-${pad(period.month)}-${pad(day)}`;
}

/** El mes de una fecha "YYYY-MM-DD". */
export function periodOf(date: string): BillingPeriod {
  const [year, month] = date.split('-').map(Number);
  return { year, month };
}

export function comparePeriods(a: BillingPeriod, b: BillingPeriod): number {
  return a.year - b.year || a.month - b.month;
}

/** Meses de `from` a `to`, ambos incluidos. Vacío si `from` es posterior. */
export function periodsBetween(from: BillingPeriod, to: BillingPeriod): BillingPeriod[] {
  const out: BillingPeriod[] = [];
  let { year, month } = from;
  while (comparePeriods({ year, month }, to) <= 0) {
    out.push({ year, month });
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
  return out;
}

export interface BillingStanding {
  status: Exclude<TenantBillingStatus, 'SIN_CONFIGURAR'>;
  unpaid: BillingPeriod[];
  overdue: BillingPeriod[];
}

/**
 * Cuánto debe un negocio hoy. Se le cobra desde `start` hasta el mes actual: un mes sin pago es
 * deuda, y es deuda vencida desde el día siguiente a su fecha límite. Los pagos adelantados
 * (meses futuros) no cuentan para hoy.
 */
export function billingStanding(input: {
  today: string;
  start: BillingPeriod;
  dueDay: number;
  paid: BillingPeriod[];
}): BillingStanding {
  const paid = new Set(input.paid.map(key));
  const unpaid = periodsBetween(input.start, periodOf(input.today)).filter((p) => !paid.has(key(p)));
  const overdue = unpaid.filter((p) => dueDateOf(p, input.dueDay) < input.today);

  const status = overdue.length > 0 ? 'VENCIDO' : unpaid.length > 0 ? 'PENDIENTE' : 'AL_DIA';
  return { status, unpaid, overdue };
}

function key(p: BillingPeriod): string {
  return `${p.year}-${p.month}`;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
