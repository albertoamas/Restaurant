import { billingStanding, dueDateOf, periodsBetween } from './billing-calendar';

describe('billing-calendar', () => {
  describe('dueDateOf', () => {
    it('usa el día de vencimiento cuando el mes lo tiene', () => {
      expect(dueDateOf({ year: 2026, month: 12 }, 29)).toBe('2026-12-29');
    });

    it('vence el último día en un febrero sin el día 29', () => {
      expect(dueDateOf({ year: 2027, month: 2 }, 29)).toBe('2027-02-28');
    });

    it('respeta el 29 de febrero en año bisiesto', () => {
      expect(dueDateOf({ year: 2028, month: 2 }, 29)).toBe('2028-02-29');
    });

    it('vence el 30 en un mes de 30 días cuando el día es 31', () => {
      expect(dueDateOf({ year: 2026, month: 4 }, 31)).toBe('2026-04-30');
    });
  });

  describe('periodsBetween', () => {
    it('cruza el cambio de año', () => {
      expect(periodsBetween({ year: 2026, month: 11 }, { year: 2027, month: 2 })).toEqual([
        { year: 2026, month: 11 }, { year: 2026, month: 12 }, { year: 2027, month: 1 }, { year: 2027, month: 2 },
      ]);
    });

    it('devuelve vacío si el inicio es posterior', () => {
      expect(periodsBetween({ year: 2027, month: 1 }, { year: 2026, month: 12 })).toEqual([]);
    });
  });

  describe('billingStanding', () => {
    const start = { year: 2026, month: 10 };

    it('está al día si pagó todos los meses hasta el actual', () => {
      const r = billingStanding({
        today: '2026-12-03', start, dueDay: 29,
        paid: [{ year: 2026, month: 10 }, { year: 2026, month: 11 }, { year: 2026, month: 12 }],
      });
      expect(r).toEqual({ status: 'AL_DIA', unpaid: [], overdue: [] });
    });

    it('queda pendiente si solo debe el mes actual antes de su fecha límite', () => {
      const r = billingStanding({
        today: '2026-12-03', start, dueDay: 29,
        paid: [{ year: 2026, month: 10 }, { year: 2026, month: 11 }],
      });
      expect(r.status).toBe('PENDIENTE');
      expect(r.unpaid).toEqual([{ year: 2026, month: 12 }]);
      expect(r.overdue).toEqual([]);
    });

    it('el día de la fecha límite todavía no está vencido', () => {
      const r = billingStanding({ today: '2026-12-29', start: { year: 2026, month: 12 }, dueDay: 29, paid: [] });
      expect(r.status).toBe('PENDIENTE');
    });

    it('vence al día siguiente de la fecha límite', () => {
      const r = billingStanding({ today: '2026-12-30', start: { year: 2026, month: 12 }, dueDay: 29, paid: [] });
      expect(r.status).toBe('VENCIDO');
      expect(r.overdue).toEqual([{ year: 2026, month: 12 }]);
    });

    it('un mes anterior sin pagar sigue como deuda vencida al cambiar de mes', () => {
      const r = billingStanding({
        today: '2026-12-03', start, dueDay: 29,
        paid: [{ year: 2026, month: 10 }],
      });
      expect(r.status).toBe('VENCIDO');
      expect(r.unpaid).toEqual([{ year: 2026, month: 11 }, { year: 2026, month: 12 }]);
      expect(r.overdue).toEqual([{ year: 2026, month: 11 }]);
    });

    it('los pagos adelantados no cuentan como deuda ni la tapan', () => {
      const r = billingStanding({
        today: '2026-12-03', start: { year: 2026, month: 12 }, dueDay: 29,
        paid: [{ year: 2027, month: 1 }],
      });
      expect(r.status).toBe('PENDIENTE');
      expect(r.unpaid).toEqual([{ year: 2026, month: 12 }]);
    });

    it('no debe nada si el cobro empieza en un mes futuro', () => {
      const r = billingStanding({ today: '2026-12-03', start: { year: 2027, month: 1 }, dueDay: 29, paid: [] });
      expect(r).toEqual({ status: 'AL_DIA', unpaid: [], overdue: [] });
    });
  });
});
