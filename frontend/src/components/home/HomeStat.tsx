import type { ReactNode } from 'react';
import { Card } from '../ui/Card';
import { Icon, type IconName } from '../ui/Icon';
import { TONE, type Tone } from '../ui/tone';

/** Cifra del día con su ícono de color: gastos, ganancia, caja. */
export function HomeStat({ icon, tone, label, value, className = '', valueClass = 'text-main' }: {
  icon: IconName;
  tone: Tone;
  label: string;
  value: ReactNode;
  className?: string;
  valueClass?: string;
}) {
  return (
    <Card padding="sm" className={`flex flex-col gap-3 sm:flex-row sm:items-center ${className}`}>
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-control ${TONE[tone].badge}`}>
        <Icon name={icon} size={22} />
      </span>
      <div className="min-w-0">
        <p className="text-label text-soft">{label}</p>
        <p className={`font-display text-title font-extrabold tabular-nums whitespace-nowrap ${valueClass}`}>{value}</p>
      </div>
    </Card>
  );
}
