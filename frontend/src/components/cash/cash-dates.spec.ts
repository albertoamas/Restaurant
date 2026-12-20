import { describe, it, expect } from 'vitest';
import { cashClosedAt, cashDay, cashMonth, cashMonthKey, cashSpan, cashTime } from './cash-dates';

// 17 oct 2026 08:00 y 23:24 en Bolivia (UTC-4).
const OPEN  = '2026-10-17T12:00:00.000Z';
const CLOSE = '2026-10-18T03:24:00.000Z';

describe('cash-dates', () => {
  it('día sin guion ni punto, hora en 24 h', () => {
    expect(cashDay(OPEN)).toBe('17 oct');
    expect(cashTime(CLOSE)).toBe('23:24');
  });

  it('un turno del mismo día muestra el horario (aunque en UTC ya sea otro día)', () => {
    expect(cashSpan({ openedAt: OPEN, closedAt: CLOSE })).toBe('08:00 a 23:24');
    expect(cashClosedAt({ openedAt: OPEN, closedAt: CLOSE })).toBe('23:24');
  });

  it('un turno que cerró otro día dice hasta cuándo', () => {
    const later = '2026-12-14T20:26:00.000Z';
    expect(cashSpan({ openedAt: OPEN, closedAt: later })).toBe('al 14 dic');
    expect(cashClosedAt({ openedAt: OPEN, closedAt: later })).toBe('14 dic, 16:26');
  });

  it('mes para agrupar, en hora de Bolivia', () => {
    expect(cashMonth('2026-12-01T02:00:00.000Z')).toBe('Noviembre 2026');
    expect(cashMonthKey('2026-12-01T02:00:00.000Z')).toBe('2026-11');
  });

  it('sin símbolos prohibidos', () => {
    const all = [cashDay(OPEN), cashSpan({ openedAt: OPEN, closedAt: '2026-12-14T20:26:00.000Z' }), cashMonth(OPEN)].join(' ');
    expect(all).not.toMatch(/[\u2014\u2013\u2192\u2190\u00b7-]/);
  });
});
