import { describe, it, expect } from 'vitest';
import { orderStamp, profileDate } from './customer-profile';

const NOW = Date.parse('2026-12-19T15:00:00Z');

describe('ficha del cliente: fechas', () => {
  it('fecha de un dato, sin puntos de abreviatura', () => {
    expect(profileDate('2026-10-05T20:08:13Z')).toBe('5 oct 2026');
  });

  it('encabezado del pedido en hora de Bolivia y 24 h', () => {
    // 00:52 UTC del 19 es 20:52 del 18 en La Paz.
    expect(orderStamp('2026-10-19T00:52:00Z', NOW)).toBe('18 oct, 20:52');
  });

  it('el año aparece solo si no es el actual', () => {
    expect(orderStamp('2025-10-18T18:05:00Z', NOW)).toBe('18 oct 2025, 14:05');
  });

  it('ningún texto usa guiones largos, flechas ni puntos medios', () => {
    for (const t of [profileDate('2026-01-05T15:00:00Z'), orderStamp('2025-01-05T15:00:00Z', NOW)]) {
      expect(t).not.toMatch(/[\u2013\u2014\u2190-\u21FF\u00B7]/);
    }
  });
});
