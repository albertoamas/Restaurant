/**
 * WhatsApp listo para wa.me: solo dígitos y con código de país. Un número boliviano de 8
 * dígitos se completa con 591. Vacío = sin WhatsApp. Devuelve 'invalid' si no tiene un largo
 * posible.
 */
export function normalizeWhatsapp(raw: string | null): string | null | 'invalid' {
  if (raw === null) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits === '') return null;
  const full = digits.length === 8 ? `591${digits}` : digits;
  return full.length < 10 || full.length > 15 ? 'invalid' : full;
}
