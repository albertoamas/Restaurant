/**
 * Teléfono de un cliente como lo necesita el enlace de WhatsApp. Los clientes se
 * cargan como se dictan ("70055566", "+591 700-55566"): un celular boliviano de 8 dígitos lleva
 * el 591 adelante; un número que ya trae código de país se deja como está.
 */
export function internationalPhone(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (/^[67]\d{7}$/.test(digits)) return `591${digits}`;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return null;
}

