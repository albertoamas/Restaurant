import type { DailySeriesItemDto } from '@pos/shared';
import { formatAmountAxis } from '../report/charts/chartFormat';
import { formatWeekdayDay } from '../../utils/date';
import { bs } from '../../utils/money';

const weekday = (day: string) =>
  new Intl.DateTimeFormat('es-BO', { timeZone: 'UTC', weekday: 'short' })
    .format(new Date(`${day}T12:00:00Z`)).replace('.', '');

/**
 * Ventas de los últimos 7 días dentro del bloque de color: el último es hoy, a pleno; los demás,
 * atenuados. Usa el color del texto que la contiene. Las barras suben una vez al entrar.
 */
export function WeekBars({ days }: { days: DailySeriesItemDto[] }) {
  const max = Math.max(...days.map((d) => d.totalSales), 1);
  const last = days.length - 1;

  return (
    <ul aria-label="Ventas de los últimos 7 días" className="flex h-40 items-stretch gap-1.5 sm:gap-2.5">
      {days.map((d, i) => {
        const isToday = i === last;
        return (
          <li key={d.date} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${formatWeekdayDay(d.date)}: ${bs(d.totalSales)}`}>
            <span className="sr-only">{formatWeekdayDay(d.date)}: {bs(d.totalSales)}</span>
            <span aria-hidden="true" className={`text-caption tabular-nums ${isToday ? 'font-bold' : 'font-medium'}`}>
              {d.totalSales > 0 ? formatAmountAxis(d.totalSales) : ''}
            </span>
            {/* 104 px es el alto de una barra completa: lo que queda tras las dos etiquetas. */}
            <span
              aria-hidden="true"
              className={`w-full max-w-12 origin-bottom rounded-t-md bg-current animate-[bar-rise_0.6s_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none ${isToday ? '' : 'opacity-45'}`}
              style={{ height: Math.max(3, Math.round((d.totalSales / max) * 104)), animationDelay: `${i * 45}ms` }}
            />
            <span aria-hidden="true" className={`text-caption ${isToday ? 'font-bold' : 'font-medium'}`}>{isToday ? 'Hoy' : weekday(d.date)}</span>
          </li>
        );
      })}
    </ul>
  );
}
