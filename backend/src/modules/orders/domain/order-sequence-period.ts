import { OrderNumberResetPeriod } from '@pos/shared';

/** Lunes de la semana de una fecha 'YYYY-MM-DD'. Se calcula en UTC: es solo calendario, sin hora. */
function mondayOf(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
}

/**
 * Clave del contador (`branch_order_sequences.period`) que le toca a una fecha de Bolivia
 * ('YYYY-MM-DD'). Mientras la clave no cambia, el número de pedido sigue subiendo.
 *
 * Las de DAILY y MONTHLY son las que ya están guardadas en producción: cambiarlas reiniciaría la
 * numeración de todos los negocios. Las demás llevan prefijo para no coincidir nunca con ellas.
 */
export function orderSequencePeriod(dateStr: string, resetPeriod: string): string {
  switch (resetPeriod) {
    case OrderNumberResetPeriod.WEEKLY:
      return `W${mondayOf(dateStr)}`;
    case OrderNumberResetPeriod.BIWEEKLY:
      // Quincena de calendario: del 1 al 15 y del 16 a fin de mes.
      return `Q${dateStr.slice(0, 7)}-${Number(dateStr.slice(8, 10)) <= 15 ? 1 : 2}`;
    case OrderNumberResetPeriod.MONTHLY:
      return dateStr.slice(0, 7);
    case OrderNumberResetPeriod.NEVER:
      return 'ALL';
    default:
      return dateStr;
  }
}

/** Contadores vigentes en esa fecha, uno por cada forma de reiniciar. */
export function currentSequencePeriods(dateStr: string): string[] {
  return Object.values(OrderNumberResetPeriod).map((p) => orderSequencePeriod(dateStr, p));
}
