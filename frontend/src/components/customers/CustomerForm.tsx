import { useState } from 'react';
import type { CreateCustomerRequest, CustomerDto, UpdateCustomerRequest } from '@pos/shared';
import { Input, Textarea } from '../ui/Input';

/**
 * Borrador de los datos de un cliente. Lo comparten "Nuevo cliente" y la edición dentro de la
 * ficha: los mismos campos, las mismas reglas.
 */
export function useCustomerDraft(customer: CustomerDto | null) {
  const [name, setName]   = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [notes, setNotes] = useState(customer?.notes ?? '');

  return {
    name, phone, email, notes, setName, setPhone, setEmail, setNotes,
    valid: name.trim().length > 0,
    /** Vuelve a los datos guardados del cliente (al empezar otra edición). */
    reset: (c: CustomerDto) => { setName(c.name); setPhone(c.phone ?? ''); setEmail(c.email ?? ''); setNotes(c.notes ?? ''); },
    /** Para editar: un campo vacío borra el dato (null). */
    toUpdate: (): UpdateCustomerRequest => ({
      name:  name.trim(),
      phone: phone.trim() || null,
      email: email.trim() || null,
      notes: notes.trim() || null,
    }),
    /** Para crear: un campo vacío no se manda. */
    toCreate: (): CreateCustomerRequest => ({
      name:  name.trim(),
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      notes: notes.trim() || undefined,
    }),
  };
}

export type CustomerDraft = ReturnType<typeof useCustomerDraft>;

/** Los campos del cliente. El botón que lo envía vive en el pie del diálogo (`form={id}`). */
export function CustomerFields({ id, draft, onSubmit }: { id: string; draft: CustomerDraft; onSubmit: () => void }) {
  return (
    <form id={id} onSubmit={(e) => { e.preventDefault(); if (draft.valid) onSubmit(); }} className="space-y-4">
      <Input label="Nombre" autoFocus value={draft.name} onChange={(e) => draft.setName(e.target.value)} placeholder="Ej.: Juan Pérez" required />
      <Input label="Teléfono (opcional)" type="tel" inputMode="tel" value={draft.phone} onChange={(e) => draft.setPhone(e.target.value)} placeholder="Ej.: 77712345" />
      <Input label="Correo (opcional)" type="email" value={draft.email} onChange={(e) => draft.setEmail(e.target.value)} placeholder="Ej.: juan@correo.com" />
      <Textarea label="Notas (opcional)" rows={2} value={draft.notes} onChange={(e) => draft.setNotes(e.target.value)} placeholder="Preferencias, alergias" />
    </form>
  );
}
