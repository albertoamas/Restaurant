import { describe, it, expect } from 'vitest';
import { internationalPhone } from './phone';

describe('internationalPhone', () => {
  it('a un celular boliviano le agrega el 591', () => {
    expect(internationalPhone('70055566')).toBe('59170055566');
    expect(internationalPhone('6 123-4567')).toBe('59161234567');
  });
  it('respeta un número que ya trae código de país', () => {
    expect(internationalPhone('+591 70055566')).toBe('59170055566');
    expect(internationalPhone('+54 9 11 2345 6789')).toBe('5491123456789');
  });
  it('un fijo o un número incompleto no sirve para WhatsApp', () => {
    expect(internationalPhone('4423456')).toBeNull();
    expect(internationalPhone('')).toBeNull();
    expect(internationalPhone(null)).toBeNull();
  });
});

