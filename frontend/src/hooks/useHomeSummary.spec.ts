import { describe, expect, it } from 'vitest';
import { fillDays } from './useHomeSummary';

describe('fillDays', () => {
  it('completa con cero los días sin ventas, en orden y también al cruzar el mes', () => {
    const days = fillDays('2026-11-28', '2026-12-02', [
      { date: '2026-12-01', totalSales: 50, orderCount: 2 },
      { date: '2026-11-28', totalSales: 10, orderCount: 1 },
    ]);
    expect(days.map((d) => [d.date, d.totalSales])).toEqual([
      ['2026-11-28', 10], ['2026-11-29', 0], ['2026-11-30', 0], ['2026-12-01', 50], ['2026-12-02', 0],
    ]);
  });
});
