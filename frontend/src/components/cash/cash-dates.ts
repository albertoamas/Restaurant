import { BOLIVIA_TZ } from '@pos/shared';
import type { CashSessionDto } from '@pos/shared';
import { toBoliviaDateString } from '../../utils/timezone';

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-BO', { timeZone: BOLIVIA_TZ, ...opts });
const dayFmt   = fmt({ day: 'numeric', month: 'short' });
const timeFmt  = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const monthFmt = fmt({ month: 'long', year: 'numeric' });

/** "19 dic" (sin el punto de la abreviatura ni guiones). */
export function cashDay(iso: string): string {
  return dayFmt.format(new Date(iso)).replace(/[.-]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** "17:09", en 24 h. */
export function cashTime(iso: string): string {
  return timeFmt.format(new Date(iso));
}

/** "Diciembre 2026": encabezado de cada mes en la lista de cierres. */
export function cashMonth(iso: string): string {
  const s = monthFmt.format(new Date(iso)).replace(' de ', ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Clave del mes en hora de Bolivia, para agrupar: "2026-12". */
export function cashMonthKey(iso: string): string {
  return toBoliviaDateString(new Date(iso)).slice(0, 7);
}

const sameDay = (a: string, b: string) =>
  toBoliviaDateString(new Date(a)) === toBoliviaDateString(new Date(b));

/** Horario del turno: "08:00 a 23:24"; si cerró otro día, "al 14 dic". */
export function cashSpan(s: Pick<CashSessionDto, 'openedAt' | 'closedAt'>): string {
  if (!s.closedAt) return cashTime(s.openedAt);
  return sameDay(s.openedAt, s.closedAt)
    ? `${cashTime(s.openedAt)} a ${cashTime(s.closedAt)}`
    : `al ${cashDay(s.closedAt)}`;
}

/** Cuándo cerró, para el detalle: "23:24", o "14 dic, 16:26" si fue otro día. */
export function cashClosedAt(s: Pick<CashSessionDto, 'openedAt' | 'closedAt'>): string {
  if (!s.closedAt) return '-';
  return sameDay(s.openedAt, s.closedAt) ? cashTime(s.closedAt) : `${cashDay(s.closedAt)}, ${cashTime(s.closedAt)}`;
}
