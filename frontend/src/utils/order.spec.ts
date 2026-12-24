import { describe, expect, it } from 'vitest';
import { cancellationSummary } from './order';

const at = '2026-12-23T15:00:00.000Z';

describe('cancellationSummary', () => {
  it('dice quién y por qué', () => {
    expect(cancellationSummary({ cancellation: { byName: 'Rosa', at, reason: 'Se fue el cliente' } })).toBe('Rosa: Se fue el cliente');
  });

  it('sin motivo o sin datos (pedidos anteriores) no queda vacío', () => {
    expect(cancellationSummary({ cancellation: { byName: 'Rosa', at, reason: null } })).toBe('Rosa: Sin motivo registrado');
    expect(cancellationSummary({ cancellation: null })).toBe('Sin motivo registrado');
  });
});
