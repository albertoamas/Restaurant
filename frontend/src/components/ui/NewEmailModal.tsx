import { useId, useState } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import { Modal } from './Modal';
import { PasswordInput } from './PasswordInput';

/**
 * Cambiar el correo con el que alguien inicia sesión: el dueño el suyo (con su contraseña) o el
 * admin el de un dueño. Se monta al abrir.
 */
export function NewEmailModal({ title, current, askPassword = false, onClose, onSubmit }: {
  title: string;
  current: string;
  askPassword?: boolean;
  onClose: () => void;
  onSubmit: (email: string, currentPassword: string) => Promise<void>;
}) {
  const formId = useId();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving]     = useState(false);
  const next  = email.trim().toLowerCase();
  const same  = next === current.toLowerCase();
  const valid = next !== '' && !same && (!askPassword || password !== '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    try { await onSubmit(next, password); } finally { setSaving(false); }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <div className="flex gap-3">
          <Button type="button" variant="secondary" fullWidth onClick={onClose} disabled={saving}>Volver</Button>
          <Button type="submit" form={formId} fullWidth loading={saving} disabled={!valid}>Guardar correo</Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        <p className="text-label text-soft break-words">Correo actual: {current}. Deja de servir para iniciar sesión.</p>
        <Input
          label="Correo nuevo"
          type="email"
          autoComplete="off"
          maxLength={255}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={same ? 'Es el mismo correo de ahora' : undefined}
        />
        {askPassword && (
          <PasswordInput label="Contraseña actual" autoComplete="current-password" value={password} onChange={setPassword} />
        )}
      </form>
    </Modal>
  );
}
