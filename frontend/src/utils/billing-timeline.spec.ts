import { describe, it, expect } from 'vitest';
import { SaasPlan, type TenantBillingDto, type TenantBillingMessageDto } from '@pos/shared';
import { addDays, billingTimeline } from './billing-timeline';
import { buildBillingMessage, suggestedMessage } from './billing-messages';

/** Café que paga Bs 220 mes vencido, vence el 29. */
const row = (over: Partial<TenantBillingDto> = {}): TenantBillingDto => ({
  tenantId: 't1', tenantName: 'Café del Centro', isActive: true, plan: SaasPlan.PRO, configured: true,
  contactName: 'Ana', whatsapp: '59171234567', customAmountBs: null, planPriceBs: 220, monthlyAmountBs: 220,
  dueDay: 29, start: { year: 2026, month: 10 }, status: 'PENDIENTE',
  unpaid: [{ year: 2026, month: 11 }], overdue: [], owedBs: 220, overdueBs: 0,
  lastPayment: null, lastMessage: null,
  ...over,
});

const msg = (type: TenantBillingMessageDto['type'], sentAt: string): TenantBillingMessageDto => ({
  id: sentAt, type, periodYear: 2026, periodMonth: 11, sentAt,
});

/** Diciembre: noviembre vencido, diciembre recién empieza. */
const onDec1 = { status: 'VENCIDO' as const, unpaid: [{ year: 2026, month: 11 }, { year: 2026, month: 12 }],
  overdue: [{ year: 2026, month: 11 }], owedBs: 440, overdueBs: 220 };

describe('el ciclo del admin: 20 recordatorio, 29 aviso, 30 suspender', () => {
  it('el 20 de noviembre sugiere el recordatorio', () => {
    expect(suggestedMessage(row(), '2026-11-20')).toBe('RECORDATORIO');
    const t = billingTimeline(row(), [], '2026-11-20');
    expect(t.steps.map((s) => [s.date, s.state])).toEqual([
      ['2026-11-20', 'today'], ['2026-11-29', 'upcoming'], ['2026-11-30', 'upcoming'],
    ]);
    expect(t.next).toEqual({ kind: 'message', type: 'RECORDATORIO', date: '2026-11-20', now: true });
  });

  it('enviado el recordatorio, lo próximo es el aviso del 29', () => {
    const t = billingTimeline(row(), [msg('RECORDATORIO', '2026-11-20T14:00:00Z')], '2026-11-22');
    expect(t.steps[0].state).toBe('done');
    expect(t.next).toEqual({ kind: 'message', type: 'AVISO_SUSPENSION', date: '2026-11-29', now: false });
  });

  it('el 29 sugiere el aviso, el día que vence', () => {
    expect(suggestedMessage(row(), '2026-11-29')).toBe('AVISO_SUSPENSION');
    expect(billingTimeline(row(), [], '2026-11-29').next).toMatchObject({ type: 'AVISO_SUSPENSION', now: true });
  });

  it('el 30 sin pago, toca suspender', () => {
    const t = billingTimeline(row({ status: 'VENCIDO', overdue: [{ year: 2026, month: 11 }], overdueBs: 220 }), [], '2026-11-30');
    expect(t.next).toEqual({ kind: 'suspend' });
    expect(t.steps[2].state).toBe('today');
  });

  it('el 1 de diciembre el mes de la ficha sigue siendo noviembre, el vencido', () => {
    expect(billingTimeline(row(onDec1), [], '2026-12-01').period).toEqual({ year: 2026, month: 11 });
  });

  it('suspendido, sugiere el mensaje de suspensión y después espera el pago', () => {
    const suspended = row({ ...onDec1, isActive: false });
    expect(suggestedMessage(suspended, '2026-12-01')).toBe('SUSPENDIDO');
    expect(billingTimeline(suspended, [], '2026-12-01').next).toMatchObject({ type: 'SUSPENDIDO', now: true });
    const sent = billingTimeline(suspended, [msg('SUSPENDIDO', '2026-12-01T13:00:00Z')], '2026-12-01');
    expect(sent.next).toEqual({ kind: 'await-payment' });
    expect(sent.steps[2]).toMatchObject({ state: 'done', sentAt: '2026-12-01T13:00:00Z' });
  });

  it('la suspensión cobra solo noviembre, no el diciembre que recién empieza', () => {
    const text = buildBillingMessage({ type: 'SUSPENDIDO', billing: row({ ...onDec1, isActive: false }) });
    expect(text).toContain('📅 *Periodo:* Noviembre 2026');
    expect(text).toContain('💰 *Saldo pendiente:* Bs 220.00');
  });

  it('al día, la ficha muestra el mes que viene', () => {
    const t = billingTimeline(row({
      status: 'AL_DIA', unpaid: [], owedBs: 0,
      lastPayment: { id: 'p', periodYear: 2026, periodMonth: 11, amountBs: 220, note: null, paidAt: '2026-11-28T15:00:00Z' },
    }), [], '2026-11-28');
    expect(t).toMatchObject({ period: { year: 2026, month: 12 }, ahead: true });
    expect(t.steps[0].date).toBe('2026-12-20');
  });

  it('con vencimiento el día 5, el recordatorio cae el mes anterior', () => {
    const t = billingTimeline(row({ dueDay: 5 }), [], '2026-10-27');
    expect(t.steps[0].date).toBe('2026-10-27');
    expect(t.steps[0].state).toBe('today');
  });

  it('suma días cruzando el año', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
});
