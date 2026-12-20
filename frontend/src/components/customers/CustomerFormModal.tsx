import { useId, useState } from 'react';
import toast from 'react-hot-toast';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { customersApi } from '../../api/customers.api';
import { handleApiError } from '../../utils/api-error';
import { CustomerFields, useCustomerDraft } from './CustomerForm';

/** Crear un cliente. Editar uno se hace dentro de su ficha (CustomerSheet). */
export function CustomerFormModal({ onClose, onSaved }: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const formId = useId();
  const draft = useCustomerDraft(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await customersApi.create(draft.toCreate());
      toast.success(`${draft.name.trim()} agregado a tus clientes`);
      onSaved();
      onClose();
    } catch (err) {
      handleApiError(err, 'Error al crear el cliente');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Nuevo cliente"
      size="sm"
      footer={
        <div className="flex gap-3">
          <Button type="button" variant="secondary" fullWidth onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form={formId} fullWidth loading={saving} disabled={!draft.valid}>Crear cliente</Button>
        </div>
      }
    >
      <CustomerFields id={formId} draft={draft} onSubmit={() => { void save(); }} />
    </Modal>
  );
}
