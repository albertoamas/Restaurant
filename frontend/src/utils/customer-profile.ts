const BOLIVIA_TZ = 'America/La_Paz';

const parts = (iso: string, opts: Intl.DateTimeFormatOptions) => {
  const list = new Intl.DateTimeFormat('es-BO', { timeZone: BOLIVIA_TZ, ...opts }).formatToParts(new Date(iso));
  return (t: Intl.DateTimeFormatPartTypes) => (list.find((p) => p.type === t)?.value ?? '').replace('.', '');
};

const yearOf = (ms: number) => parts(new Date(ms).toISOString(), { year: 'numeric' })('year');

/** Fecha completa para un dato de la ficha: "5 oct 2026". En hora de Bolivia. */
export function profileDate(iso: string): string {
  const get = parts(iso, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${get('day')} ${get('month')} ${get('year')}`;
}

/**
 * Encabezado de un pedido del historial: "18 oct, 20:52". El año aparece solo si no es el
 * actual: "18 oct 2025, 20:52". Hora en 24 h, en hora de Bolivia.
 */
export function orderStamp(iso: string, now: number = Date.now()): string {
  const get = parts(iso, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const year = get('year') === yearOf(now) ? '' : ` ${get('year')}`;
  return `${get('day')} ${get('month')}${year}, ${get('hour')}:${get('minute')}`;
}
