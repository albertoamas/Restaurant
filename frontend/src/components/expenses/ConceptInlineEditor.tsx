import { useState } from 'react';
import toast from 'react-hot-toast';
import type { ExpenseCategoryDto, ExpenseConceptDto } from '@pos/shared';
import { expensesApi } from '../../api/expenses.api';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';
import { parseConceptPrice } from './ExpenseConceptFields';
import { handleApiError } from '../../utils/api-error';

/**
 * Editar un gasto de Mis gastos en su propia fila: nombre, categoría, unidad y precio habitual.
 * "Quitar de la lista" lo confirma quien lo monta (`onRemove`).
 */
export function ConceptInlineEditor({ concept, categories, onDone, onSaved, onRemove }: {
  concept: ExpenseConceptDto;
  categories: ExpenseCategoryDto[];
  onDone: () => void;
  onSaved: () => void;
  onRemove: () => void;
}) {
  const [name, setName]             = useState(concept.name);
  const [categoryId, setCategoryId] = useState(concept.categoryId);
  const [unit, setUnit]             = useState(concept.unit ?? '');
  const [price, setPrice]           = useState(concept.defaultUnitPrice ? String(concept.defaultUnitPrice) : '');
  const [saving, setSaving]         = useState(false);

  const valid = name.trim() !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    try {
      await expensesApi.updateConcept(concept.id, {
        categoryId,
        name:             name.trim(),
        unit:             unit.trim() || null,
        defaultUnitPrice: parseConceptPrice(price),
      });
      toast.success('Gasto actualizado');
      onSaved();
      onDone();
    } catch (err) {
      handleApiError(err, 'No se pudo actualizar el gasto');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onDone(); } }}
      aria-label={`Editar ${concept.name}`}
      className="space-y-3 bg-info-soft/40 px-4 py-3"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Nombre" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={150} inputSize="sm" />
        <Select label="Categoría" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} inputSize="sm">
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Input
          label="Se compra por"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="kg, litro, caja. Vacío: monto libre"
          maxLength={20}
          inputSize="sm"
        />
        <Input
          label="Precio habitual"
          type="number" inputMode="decimal" min="0" step="0.01"
          leftAddon="Bs"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="0.00"
          inputSize="sm"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="danger" size="sm" onClick={onRemove} disabled={saving}>
          Quitar de la lista
        </Button>
        <span className="flex-1" />
        <Button type="button" variant="secondary" size="sm" onClick={onDone} disabled={saving}>Cancelar</Button>
        <Button type="submit" size="sm" loading={saving} disabled={!valid}>Guardar</Button>
      </div>
    </form>
  );
}
