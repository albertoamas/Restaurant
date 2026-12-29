import { useState } from 'react';
import toast from 'react-hot-toast';
import type { OptionGroupDto } from '@pos/shared';
import { optionGroupsApi } from '../../api/option-groups.api';
import { useOptionGroups } from '../../hooks/useOptionGroups';
import { handleApiError } from '../../utils/api-error';
import { Button } from '../ui/Button';
import { ConfirmModal } from '../ui/ConfirmModal';
import { EmptyState } from '../ui/EmptyState';
import { Icon } from '../ui/Icon';
import { Skeleton } from '../ui/Skeleton';
import { OptionGroupModal } from './OptionGroupModal';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "9 opciones, 1 agotada" */
function optionsSummary({ options }: OptionGroupDto): string {
  const off = options.filter((o) => !o.isActive).length;
  return count(options.length, 'opción', 'opciones') + (off > 0 ? `, ${count(off, 'agotada', 'agotadas')}` : '');
}

/** Listas que se eligen al vender (salsas, extras, sabores). Todo se cambia al abrir una. */
export function ProductOptions({ createOpen, onCreate, onCreateClose }: {
  /** "Nueva lista" vive en el encabezado de la página. */
  createOpen: boolean;
  onCreate: () => void;
  onCreateClose: () => void;
}) {
  const { groups, loading, reload } = useOptionGroups();
  const [editing, setEditing] = useState<OptionGroupDto | null>(null);
  const [removing, setRemoving] = useState<OptionGroupDto | null>(null);
  const [busy, setBusy] = useState(false);

  const handleRemove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await optionGroupsApi.delete(removing.id);
      toast.success(`Lista ${removing.name} eliminada`);
      setRemoving(null);
      setEditing(null);
      reload();
    } catch (err) {
      handleApiError(err, 'No se pudo eliminar la lista');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {groups.length > 0 && <p className="text-label text-soft">Para usar una lista, edita el producto y agrégala en Opciones al vender.</p>}

      {loading ? (
        <Skeleton variant="card" />
      ) : groups.length === 0 ? (
        <EmptyState
          icon="menu"
          title="Todavía no tienes listas"
          description="Sirven para lo que el cliente elige: salsas, extras, sabores, término de la carne. Después las agregas en cada producto."
          action={<Button onClick={onCreate}>Crear la primera</Button>}
        />
      ) : (
        <ul className="overflow-hidden rounded-card border border-line bg-surface-card shadow-raised divide-y divide-line">
          {groups.map((group) => {
            return (
              <li key={group.id}>
                <button
                  type="button"
                  onClick={() => setEditing(group)}
                  aria-label={`Editar ${group.name}`}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-body font-semibold text-main">{group.name}</span>
                    <span className="block text-label text-soft">{optionsSummary(group)}</span>
                  </span>
                  <Icon name="chevron-right" size={18} className="shrink-0 text-muted" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {(createOpen || editing) && (
        <OptionGroupModal
          key={editing?.id ?? 'nueva'}
          group={editing}
          onClose={() => { setEditing(null); onCreateClose(); }}
          onSaved={reload}
          onDelete={setRemoving}
        />
      )}

      <ConfirmModal
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={handleRemove}
        loading={busy}
        variant="danger"
        title={removing ? `Eliminar la lista ${removing.name}` : 'Eliminar lista'}
        message="Los productos dejan de pedirla al venderlos. Los pedidos ya hechos no cambian."
        confirmLabel="Eliminar lista"
        cancelLabel="Volver"
      />
    </div>
  );
}
