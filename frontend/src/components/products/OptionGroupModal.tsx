import { useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import type { OptionGroupDto } from '@pos/shared';
import { optionGroupsApi } from '../../api/option-groups.api';
import { handleApiError } from '../../utils/api-error';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Toggle } from '../ui/Toggle';

interface Row {
  key: number;
  /** Falta en las nuevas. */
  id?: string;
  name: string;
  price: string;
  isActive: boolean;
}

const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_5.25rem_3.75rem_1.75rem] items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_6rem_5rem_2.25rem] sm:gap-2';

/** Crear (`group` null) o editar una lista. En qué productos se elige va en la ficha de cada producto. Se monta al abrir. */
export function OptionGroupModal({ group, onClose, onSaved, onDelete }: {
  group: OptionGroupDto | null;
  onClose: () => void;
  onSaved: () => void;
  /** Pide eliminarla (la confirmación vive en la pantalla). */
  onDelete: (group: OptionGroupDto) => void;
}) {
  const formId = useId();
  const nextKey = useRef(0);
  const row = (o: Partial<Row> = {}): Row => ({ key: nextKey.current++, name: '', price: '', isActive: true, ...o });

  const [name, setName] = useState(group?.name ?? '');
  const [rows, setRows] = useState<Row[]>(() =>
    group ? group.options.map((o) => row({ id: o.id, name: o.name, price: o.extraPrice ? String(o.extraPrice) : '', isActive: o.isActive })) : [row()]);
  /** Fila recién agregada: recibe el cursor. */
  const [focusKey, setFocusKey] = useState<number | null>(null);
  /** Fila cuyo precio extra se está escribiendo. Sin precio y sin escribirlo, el campo no se muestra. */
  const [pricing, setPricing] = useState<number | null>(null);
  const names = useRef(new Map<number, HTMLInputElement>());
  useEffect(() => { if (focusKey !== null) names.current.get(focusKey)?.focus(); }, [focusKey]);

  const [saving, setSaving] = useState(false);
  const options = rows.filter((r) => r.name.trim() !== '');
  const valid = name.trim() !== '' && options.length > 0;

  const update = (key: number, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addAfter = (key?: number, lines: string[] = ['']) => {
    const added = lines.map((line) => row({ name: line }));
    setRows((prev) => {
      const at = key === undefined ? prev.length : prev.findIndex((r) => r.key === key) + 1;
      return [...prev.slice(0, at), ...added, ...prev.slice(at)];
    });
    setFocusKey(added[added.length - 1].key);
  };

  /** Enter pasa a la fila siguiente, o agrega una: cargar 15 sabores es escribir y Enter. */
  const onEnter = (e: React.KeyboardEvent, key: number) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const next = rows[rows.findIndex((r) => r.key === key) + 1];
    if (next) names.current.get(next.key)?.focus();
    else addAfter(key);
  };
  /** Una lista copiada de otro lado entra una por fila. */
  const onPaste = (e: React.ClipboardEvent, current: Row) => {
    const lines = e.clipboardData.getData('text').split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2 || current.name.trim() !== '') return;
    e.preventDefault();
    update(current.key, { name: lines[0] });
    addAfter(current.key, lines.slice(1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    try {
      await optionGroupsApi.save({
        name: name.trim(),
        options: options.map((r) => ({ id: r.id, name: r.name.trim(), extraPrice: Number(r.price) || 0, isActive: r.isActive })),
      }, group?.id);
      toast.success(group ? 'Lista guardada' : `Lista ${name.trim()} creada`);
      onSaved();
      onClose();
    } catch (err) {
      handleApiError(err, 'No se pudo guardar la lista');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={group?.name ?? 'Nueva lista'}
      size="lg"
      footer={
        <div className="flex gap-3">
          {group && (
            <Button type="button" variant="ghost" onClick={() => onDelete(group)} disabled={saving} aria-label={`Eliminar ${group.name}`} title="Eliminar lista">
              <Icon name="trash" size={18} />
            </Button>
          )}
          <Button type="button" variant="secondary" fullWidth onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form={formId} fullWidth loading={saving} disabled={!valid}>{group ? 'Guardar' : 'Crear lista'}</Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-5">
        <Input label="Nombre de la lista" autoFocus={!group} maxLength={60} placeholder="Ej.: salsas" value={name} onChange={(e) => setName(e.target.value)} />
        <div>
          <div aria-hidden="true" className={`${COLUMNS} mb-1.5 text-label font-medium text-soft`}>
            <span>Opción</span>
            <span />
            <span className="text-center text-caption leading-5">Disponible</span>
          </div>
          <ul className="space-y-2">
            {rows.map((r, i) => {
              const label = r.name.trim() || `opción ${i + 1}`;
              return (
                <li key={r.key} className={COLUMNS}>
                  <Input
                    ref={(el) => { if (el) names.current.set(r.key, el); else names.current.delete(r.key); }}
                    aria-label={`Nombre de la opción ${i + 1}`}
                    maxLength={60}
                    className={r.isActive ? '' : 'line-through opacity-60'}
                    value={r.name}
                    onChange={(e) => update(r.key, { name: e.target.value })}
                    onKeyDown={(e) => onEnter(e, r.key)}
                    onPaste={(e) => onPaste(e, r)}
                  />
                  {r.price !== '' || pricing === r.key ? (
                    <Input
                      aria-label={`Precio extra de ${label}`}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      leftAddon="Bs"
                      className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                      autoFocus={pricing === r.key}
                      value={r.price}
                      onChange={(e) => update(r.key, { price: e.target.value })}
                      onFocus={() => setPricing(r.key)}
                      onBlur={() => { setPricing(null); if (!Number(r.price)) update(r.key, { price: '' }); }}
                      onKeyDown={(e) => onEnter(e, r.key)}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPricing(r.key)}
                      aria-label={`Agregar precio extra a ${label}`}
                      className="flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-control text-label font-semibold text-soft transition-colors hover:bg-surface-2 hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60"
                    >
                      <Icon name="plus" size={14} strokeWidth={2} />
                      Precio
                    </button>
                  )}
                  <span className="flex justify-center">
                    <Toggle checked={r.isActive} onChange={() => update(r.key, { isActive: !r.isActive })} label={`${label} disponible`} />
                  </span>
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.filter((o) => o.key !== r.key))}
                    aria-label={`Quitar ${label}`}
                    className="flex h-11 w-full items-center justify-center rounded-control text-muted transition-colors hover:bg-danger-soft hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60"
                  >
                    <Icon name="x" size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
          <Button type="button" variant="ghost" className="mt-2" onClick={() => addAfter()}>
            <Icon name="plus" size={18} />
            Agregar opción
          </Button>
        </div>
      </form>
    </Modal>
  );
}
