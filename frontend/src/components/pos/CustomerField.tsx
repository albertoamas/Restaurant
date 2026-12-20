import { useState } from 'react';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';
import { CustomerPickerDialog, type CustomerChoice } from './CustomerPickerDialog';

export interface CustomerShown {
  name: string;
  /** "12 compras", "Nuevo, 71234567" o el teléfono. */
  detail: string;
}

interface Props {
  value: CustomerShown | null;
  onPick: (choice: CustomerChoice) => void;
  onClear: () => void;
  /** Hay un sorteo activo: el campo vacío recuerda anotar al cliente. No bloquea nada. */
  raffleHint?: boolean;
}

/**
 * Cliente de un pedido, opcional: "+ Agregar cliente" o el elegido con "Cambiar" y una cruz para
 * quitarlo. El mismo en el cobro de Vender y en Editar pedido; los dos abren la misma ventana.
 */
export function CustomerField({ value, onPick, onClear, raffleHint = false }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      {value ? (
        <div className="flex min-h-13 items-center gap-3 rounded-control border border-line bg-surface-2 py-1.5 pl-3 pr-1">
          <Avatar name={value.name} size="sm" tone="brand" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-semibold text-main">{value.name}</span>
            <span className="block truncate text-caption text-soft">{value.detail}</span>
          </span>
          <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>Cambiar</Button>
          <Button variant="ghost" size="sm" className="w-9 px-0 text-soft" aria-label="Quitar cliente" title="Quitar cliente" onClick={onClear}>
            <Icon name="x" size={18} strokeWidth={2.25} />
          </Button>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-control border-[1.5px] border-dashed border-line-strong bg-surface-card px-4 text-body font-semibold text-soft transition-colors hover:border-primary-500 hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60"
          >
            <Icon name="plus" size={17} strokeWidth={2} />
            Agregar cliente
          </button>
          {raffleHint && (
            <Notice tone="info" icon="ticket" className="mt-2">
              Hay un sorteo activo: agrega el cliente para que reciba sus tickets.
            </Notice>
          )}
        </>
      )}
      <CustomerPickerDialog
        isOpen={open}
        onClose={() => setOpen(false)}
        onPick={(choice) => { setOpen(false); onPick(choice); }}
      />
    </div>
  );
}
