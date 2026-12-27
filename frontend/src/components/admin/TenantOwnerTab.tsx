import { useId, useState } from 'react';
import toast from 'react-hot-toast';
import { adminApi, type TenantRow } from '../../api/admin.api';
import { ActionList, ActionRow } from '../ui/ActionRow';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Input } from '../ui/Input';
import { NewPasswordModal } from '../ui/NewPasswordModal';
import { handleApiError } from '../../utils/api-error';
import { editablePhone } from '../../utils/whatsapp';

/** Datos del dueño: se leen y se editan en el mismo lugar. El WhatsApp es el de Cobros. */
export function TenantOwnerTab({ tenant, onChange }: {
  tenant: TenantRow;
  onChange: (changes: Partial<TenantRow>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const { owner, billing } = tenant;

  if (!owner) {
    return <EmptyState icon="user-circle" title="Sin dueño registrado" description="Este negocio no tiene una cuenta de dueño." />;
  }

  const resetPassword = async (password: string) => {
    try {
      await adminApi.resetUserPassword(owner.id, password);
      toast.success(`Contraseña de ${owner.name} cambiada`);
      setPasswordOpen(false);
    } catch (err) {
      handleApiError(err, 'No se pudo cambiar la contraseña');
    }
  };

  const rows = [
    ['Nombre', owner.name],
    ['Correo', owner.email],
    ['WhatsApp', billing ? editablePhone(billing.whatsapp) || '-' : 'Se agrega en Cobros'],
  ];

  return (
    <div className="space-y-6">
      {editing ? (
        <OwnerForm tenant={tenant} owner={owner} onChange={onChange} onClose={() => setEditing(false)} />
      ) : (
        <div className="rounded-card border border-line px-4 pb-4">
          <dl className="divide-y divide-line">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-label text-soft">{label}</dt>
                <dd className="min-w-0 break-words text-right text-body text-main">{value}</dd>
              </div>
            ))}
          </dl>
          <Button variant="secondary" size="sm" className="mt-1" onClick={() => setEditing(true)}>Editar datos</Button>
        </div>
      )}

      <ActionList>
        <ActionRow
          icon="lock"
          title="Cambiar su contraseña"
          description="Si la olvidó. La anterior deja de funcionar."
          onClick={() => setPasswordOpen(true)}
        />
      </ActionList>

      {passwordOpen && <NewPasswordModal name={owner.name} onClose={() => setPasswordOpen(false)} onSubmit={resetPassword} />}
    </div>
  );
}

function OwnerForm({ tenant, owner, onChange, onClose }: {
  tenant: TenantRow;
  owner: NonNullable<TenantRow['owner']>;
  onChange: (changes: Partial<TenantRow>) => void;
  onClose: () => void;
}) {
  const formId = useId();
  const [name, setName]   = useState(owner.name);
  const [email, setEmail] = useState(owner.email);
  const [phone, setPhone] = useState(editablePhone(tenant.billing?.whatsapp ?? null));
  const [saving, setSaving] = useState(false);
  const valid = name.trim().length >= 2 && email.trim() !== '';
  const newEmail = email.trim().toLowerCase() !== owner.email.toLowerCase();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    try {
      const saved = await adminApi.updateOwner(owner.id, {
        name: name.trim(),
        email: email.trim(),
        ...(tenant.billing ? { whatsapp: phone.trim() || null } : {}),
      });
      onChange({
        owner: { ...owner, name: saved.name, email: saved.email },
        ...(tenant.billing ? { billing: { whatsapp: saved.whatsapp } } : {}),
      });
      toast.success('Datos del dueño guardados');
      onClose();
    } catch (err) {
      handleApiError(err, 'No se pudieron guardar los datos');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form id={formId} onSubmit={submit} className="space-y-4 rounded-card border border-line p-4">
      <Input label="Nombre" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      <Input
        label="Correo"
        type="email"
        autoComplete="off"
        maxLength={255}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        hint={newEmail ? 'Entrará con este correo. El anterior deja de servir: avísale.' : 'Con este correo inicia sesión.'}
      />
      <Input
        label="WhatsApp"
        type="tel"
        inputMode="tel"
        placeholder="71234567"
        maxLength={30}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        disabled={!tenant.billing}
        hint={tenant.billing ? 'El mismo de Cobros.' : 'Primero configura su mensualidad en Cobros.'}
      />
      <div className="flex gap-3">
        <Button type="button" variant="secondary" fullWidth onClick={onClose} disabled={saving}>Volver</Button>
        <Button type="submit" fullWidth loading={saving} disabled={!valid}>Guardar</Button>
      </div>
    </form>
  );
}
