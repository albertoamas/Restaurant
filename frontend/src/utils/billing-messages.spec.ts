import { describe, it, expect } from 'vitest';
import { SaasPlan, type TenantBillingDto } from '@pos/shared';
import {
  buildBillingMessage, dueDateLabel, formatWhatsapp, messageDeadline, periodsLabel, suggestedMessage, whatsappUrl,
} from './billing-messages';

const billing = (over: Partial<TenantBillingDto> = {}): TenantBillingDto => ({
  tenantId: 't1',
  tenantName: 'Pollos Doña Ana',
  isActive: true,
  plan: SaasPlan.PRO,
  configured: true,
  contactName: 'Ana Pérez',
  whatsapp: '59171234567',
  customAmountBs: null,
  planPriceBs: 150,
  monthlyAmountBs: 150,
  dueDay: 29,
  start: { year: 2026, month: 11 },
  status: 'PENDIENTE',
  unpaid: [{ year: 2026, month: 12 }],
  overdue: [],
  owedBs: 150,
  overdueBs: 0,
  lastPayment: null,
  lastMessage: null,
  ...over,
});

describe('buildBillingMessage', () => {
  it('arma el recordatorio con la plantilla exacta', () => {
    expect(buildBillingMessage({ type: 'RECORDATORIO', billing: billing(), deadline: '2026-12-29' })).toBe([
      '💳 *YankoPOS | Recordatorio de pago*',
      '',
      'Estimado/a *Ana Pérez*, le recordamos el pago mensual de su sistema YankoPOS.',
      '',
      '📅 *Periodo:* Diciembre 2026',
      '💰 *Monto:* Bs 150.00',
      '📌 *Fecha límite:* 29 de diciembre',
      '',
      'Por favor, envíenos su comprobante una vez realizado el pago.',
      '',
      '¡Gracias por confiar en *YankoSoft*!',
    ].join('\n'));
  });

  it('saluda al negocio si no tiene contacto de cobro', () => {
    const text = buildBillingMessage({ type: 'RECORDATORIO', billing: billing({ contactName: null }) });
    expect(text).toContain('Estimado/a *Pollos Doña Ana*');
  });

  it('el aviso de suspensión nombra el mes en minúscula y usa el precio especial', () => {
    const text = buildBillingMessage({
      type: 'AVISO_SUSPENSION', billing: billing({ monthlyAmountBs: 120, customAmountBs: 120 }),
    });
    expect(text).toContain('su mensualidad de *diciembre* continúa pendiente');
    expect(text).toContain('💰 *Monto:* Bs 120.00');
  });

  it('la suspensión suma todos los meses adeudados', () => {
    const text = buildBillingMessage({
      type: 'SUSPENDIDO',
      billing: billing({ unpaid: [{ year: 2026, month: 11 }, { year: 2026, month: 12 }], owedBs: 300 }),
    });
    expect(text).toContain('📅 *Periodo:* Noviembre y Diciembre 2026');
    expect(text).toContain('💰 *Saldo pendiente:* Bs 300.00');
  });

  it('la renovación confirma el mes y el monto del pago registrado', () => {
    const text = buildBillingMessage({
      type: 'RENOVACION',
      billing: billing(),
      payment: { id: 'p1', periodYear: 2026, periodMonth: 12, amountBs: 140, note: null, paidAt: '2026-12-03T15:00:00Z' },
    });
    expect(text).toContain('📅 *Periodo:* Diciembre 2026');
    expect(text).toContain('💰 *Monto pagado:* Bs 140.00');
    expect(text).toContain('✅ *Estado:* Activo');
  });

  it('no usa guiones largos, flechas ni puntos medios', () => {
    for (const type of ['RECORDATORIO', 'AVISO_SUSPENSION', 'SUSPENDIDO', 'RENOVACION'] as const) {
      expect(buildBillingMessage({ type, billing: billing() })).not.toMatch(/[—–→←↑↓·]/);
    }
  });
});

describe('fecha límite del mensaje', () => {
  it('usa la del mes mientras no haya pasado', () => {
    expect(messageDeadline({ year: 2026, month: 12 }, 29, '2026-12-03')).toBe('2026-12-29');
    expect(messageDeadline({ year: 2026, month: 12 }, 29, '2026-12-29')).toBe('2026-12-29');
  });

  it('si ya pasó, propone un plazo nuevo de 3 días', () => {
    expect(messageDeadline({ year: 2026, month: 10 }, 29, '2026-12-03')).toBe('2026-12-06');
  });

  it('el plazo nuevo cruza el fin de año', () => {
    expect(messageDeadline({ year: 2026, month: 11 }, 29, '2026-12-30')).toBe('2027-01-02');
  });

  it('el aviso de un mes vencido no escribe una fecha pasada', () => {
    const text = buildBillingMessage({
      type: 'AVISO_SUSPENSION', billing: billing(), period: { year: 2026, month: 10 }, deadline: '2026-12-06',
    });
    expect(text).toContain('📌 *Fecha límite:* 6 de diciembre');
    expect(text).toContain('su mensualidad de *octubre* continúa pendiente');
  });
});

describe('fechas y periodos', () => {
  it('la fecha límite de febrero cae en su último día', () => {
    expect(dueDateLabel({ year: 2027, month: 2 }, 29)).toBe('28 de febrero');
  });

  it('periodos de distintos años llevan cada uno su año', () => {
    expect(periodsLabel([{ year: 2026, month: 12 }, { year: 2027, month: 1 }])).toBe('Diciembre 2026 y Enero 2027');
  });

  it('tres meses del mismo año', () => {
    expect(periodsLabel([{ year: 2026, month: 10 }, { year: 2026, month: 11 }, { year: 2026, month: 12 }]))
      .toBe('Octubre, Noviembre y Diciembre 2026');
  });
});

describe('suggestedMessage', () => {
  const vencido = { status: 'VENCIDO' as const, overdue: [{ year: 2026, month: 12 }], overdueBs: 150 };

  it('sugiere según la situación del negocio', () => {
    expect(suggestedMessage(billing(), '2026-12-10')).toBe('RECORDATORIO');
    expect(suggestedMessage(billing(vencido), '2026-12-30')).toBe('AVISO_SUSPENSION');
    expect(suggestedMessage(billing({ ...vencido, isActive: false }), '2026-12-30')).toBe('SUSPENDIDO');
    expect(suggestedMessage(billing({ status: 'AL_DIA', unpaid: [] }), '2026-12-10')).toBe('RENOVACION');
  });
});

describe('WhatsApp', () => {
  it('los emojis de 4 bytes viajan en UTF-8 completo', () => {
    expect(whatsappUrl('59171234567', '💳')).toBe('https://api.whatsapp.com/send?phone=59171234567&text=%F0%9F%92%B3');
  });

  it('codifica el texto con emojis y saltos de línea en el enlace', () => {
    expect(whatsappUrl('59171234567', '✅ *Hola*\nBs 150')).toBe(
      'https://api.whatsapp.com/send?phone=59171234567&text=%E2%9C%85%20*Hola*%0ABs%20150',
    );
  });

  it('muestra el número boliviano con su código', () => {
    expect(formatWhatsapp('59171234567')).toBe('+591 71234567');
    expect(formatWhatsapp('5491123456789')).toBe('+5491123456789');
  });
});
