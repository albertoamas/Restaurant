import { useSocket } from '../../context/socket.context';
import { TONE } from '../ui/tone';

const STATUS = {
  connected:    { label: 'En vivo',      tone: 'success', pulse: false },
  reconnecting: { label: 'Reconectando', tone: 'warning', pulse: true },
  disconnected: { label: 'Sin conexión', tone: 'danger',  pulse: false },
} as const;

/**
 * Estado de la conexión en tiempo real. Si todo anda bien, solo un punto verde (no ocupa la
 * barra todo el día); si se corta, aparece el texto para que se note.
 */
export function ConnectionStatus() {
  const { status } = useSocket();
  const s = STATUS[status];
  const tone = TONE[s.tone];

  const dot = (
    <span className="relative flex h-2 w-2 shrink-0">
      {s.pulse && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${tone.dot}`} />}
      <span className={`relative inline-flex h-2 w-2 rounded-full ${tone.dot}`} />
    </span>
  );

  if (status === 'connected') {
    return (
      <span role="status" aria-live="polite" title={s.label} className="flex h-10 w-6 items-center justify-center">
        {dot}
        <span className="sr-only">{s.label}</span>
      </span>
    );
  }

  return (
    <span role="status" aria-live="polite" className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-semibold ${tone.badge}`}>
      {dot}
      {s.label}
    </span>
  );
}
