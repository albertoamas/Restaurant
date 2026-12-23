import { OrderNumberResetPeriod } from '@pos/shared';
import { currentSequencePeriods, orderSequencePeriod } from './order-sequence-period';

const { DAILY, WEEKLY, BIWEEKLY, MONTHLY, NEVER } = OrderNumberResetPeriod;

describe('orderSequencePeriod', () => {
  // Estas claves ya existen en producción: si cambian, se reinicia la numeración de los negocios.
  it('mantiene las claves guardadas de cada día y cada mes', () => {
    expect(orderSequencePeriod('2026-12-23', DAILY)).toBe('2026-12-23');
    expect(orderSequencePeriod('2026-12-23', MONTHLY)).toBe('2026-12');
  });

  it('un valor desconocido se trata como cada día', () => {
    expect(orderSequencePeriod('2026-12-23', 'OTRO')).toBe('2026-12-23');
  });

  it('cada semana va de lunes a domingo, también al cruzar el año', () => {
    expect(orderSequencePeriod('2026-12-28', WEEKLY)).toBe('W2026-12-28'); // lunes
    expect(orderSequencePeriod('2027-01-03', WEEKLY)).toBe('W2026-12-28'); // domingo
    expect(orderSequencePeriod('2027-01-04', WEEKLY)).toBe('W2027-01-04');
  });

  it('cada 15 días reinicia el 1 y el 16', () => {
    expect(orderSequencePeriod('2026-12-01', BIWEEKLY)).toBe('Q2026-12-1');
    expect(orderSequencePeriod('2026-12-15', BIWEEKLY)).toBe('Q2026-12-1');
    expect(orderSequencePeriod('2026-12-16', BIWEEKLY)).toBe('Q2026-12-2');
    expect(orderSequencePeriod('2026-12-31', BIWEEKLY)).toBe('Q2026-12-2');
    expect(orderSequencePeriod('2027-01-01', BIWEEKLY)).toBe('Q2027-01-1');
  });

  it('nunca usa siempre el mismo contador', () => {
    expect(orderSequencePeriod('2026-12-23', NEVER)).toBe(orderSequencePeriod('2031-05-02', NEVER));
  });

  it('cada forma de reiniciar tiene su propio contador, sin repetirse', () => {
    const periods = currentSequencePeriods('2026-12-01');
    expect(new Set(periods).size).toBe(Object.values(OrderNumberResetPeriod).length);
  });
});
