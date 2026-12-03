import { useState } from 'react';
import type { TenantBillingDto, UpdateTenantBillingRequest } from '@pos/shared';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { bs } from '../../utils/money';
import { monthName } from '../../utils/billing-messages';
import { toBoliviaDateString } from '../../utils/timezone';

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** WhatsApp guardado (591XXXXXXXX) como se escribe en Bolivia: sin el 591. */
const editablePhone = (w: string | null) => (w && w.startsWith('591') && w.length === 11 ? w.slice(3) : w ?? '');

/** Datos de cobro de un negocio: a quién escribirle, cuánto y qué día vence. */
export function BillingConfigModal({ row, onClose, onSubmit }: {
  row: TenantBillingDto;
  onClose: () => void;
  onSubmit: (data: UpdateTenantBillingRequest) => Promise<void>;
}) {
  const [year, month] = toBoliviaDateString(new Date()).split('-').map(Number);
  const [contactName, setContactName] = useState(row.contactName ?? '');
  const [whatsapp, setWhatsapp] = useState(editablePhone(row.whatsapp));
  const [customAmount, setCustomAmount] = useState(row.customAmountBs !== null ? row.customAmountBs.toFixed(2) : '');
  const [dueDay, setDueDay] = useState(String(row.dueDay));
  const [startMonth, setStartMonth] = useState(String(row.start?.month ?? month));
  const [startYear, setStartYear] = useState(String(row.start?.year ?? year));
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);

  const day = Number(dueDay);
  const dayError = !Number.isInteger(day) || day < 1 || day > 31 ? 'Del 1 al 31' : undefined;
  const amount = Number(customAmount);
  const amountError = customAmount !== '' && !(amount > 0) ? 'Mayor a 0' : undefined;
  const yearNum = Number(startYear);
  const yearError = !Number.isInteger(yearNum) || yearNum < 2020 || yearNum > 2100 ? 'Año no válido' : undefined;
  const valid = !dayError && !amountError && !yearError;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    try {
      await onSubmit({
        contactName: contactName.trim() || null,
        whatsapp: whatsapp.trim() || null,
        customAmountBs: customAmount === '' ? null : Math.round(amount * 100) / 100,
        dueDay: day,
        startYear: yearNum,
        startMonth: Number(startMonth),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={saving ? () => {} : onClose}
      title={row.tenantName}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="billing-config" disabled={!valid || saving}>{saving ? 'Guardando' : 'Guardar'}</Button>
        </div>
      }
    >
      <form id="billing-config" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Contacto"
            placeholder={row.tenantName}
            maxLength={100}
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
          />
          <Input
            label="WhatsApp"
            type="tel"
            inputMode="tel"
            placeholder="71234567"
            maxLength={30}
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
          />
          <Input
            label="Monto al mes (Bs)"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder={row.planPriceBs.toFixed(2)}
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            error={amountError}
            hint={amountError ? undefined : `Vacío: ${bs(row.planPriceBs)} del plan`}
          />
          <Input
            label="Vence el día"
            type="number"
            inputMode="numeric"
            min="1"
            max="31"
            value={dueDay}
            onChange={(e) => setDueDay(e.target.value)}
            error={dayError}
          />
        </div>

        {more ? (
          <div className="grid grid-cols-2 gap-3">
            <Select label="Cobrar desde" value={startMonth} onChange={(e) => setStartMonth(e.target.value)}>
              {MONTHS.map((m) => <option key={m} value={m}>{capitalize(monthName(m))}</option>)}
            </Select>
            <Input
              label="Año"
              type="number"
              inputMode="numeric"
              min="2020"
              max="2100"
              value={startYear}
              onChange={(e) => setStartYear(e.target.value)}
              error={yearError}
            />
          </div>
        ) : (
          <button type="button" onClick={() => setMore(true)} className="text-label font-medium text-primary-700 hover:underline dark:text-primary-400">
            Cobrar desde {capitalize(monthName(Number(startMonth)))} {startYear}. Cambiar
          </button>
        )}
      </form>
    </Modal>
  );
}
