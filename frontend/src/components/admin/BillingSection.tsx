import { useEffect, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import type {
  BillingPeriod, DeletedTenantDto, RegisterTenantPaymentResponse, TenantBillingDto, TenantBillingMessageDto, TenantPaymentDto,
  UpdateTenantBillingRequest,
} from '@pos/shared';
import { adminApi } from '../../api/admin.api';
import { ActionMenu } from '../ui/ActionMenu';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmModal } from '../ui/ConfirmModal';
import { EmptyState } from '../ui/EmptyState';
import { Icon } from '../ui/Icon';
import { Skeleton } from '../ui/Skeleton';
import { handleApiError } from '../../utils/api-error';
import { bs } from '../../utils/money';
import {
  BILLING_MESSAGE_LABELS, dueDateLabel, periodLabel, periodsLabel, suggestedMessage, type BillingMessageType,
} from '../../utils/billing-messages';
import { formatBoliviaDayMonth } from '../../utils/date';
import { BillingConfigModal } from './BillingConfigModal';
import { BillingDetailModal } from './BillingDetailModal';
import { BillingMessageModal } from './BillingMessageModal';
import { RegisterPaymentModal } from './RegisterPaymentModal';

/**
 * Lo que está abierto. Guarda el id y no la fila: así el modal muestra siempre la fila al día
 * (después de un pago o de suspender cambia lo que debe y el mensaje sugerido).
 */
type Dialog =
  | { kind: 'pay' | 'config' | 'suspend'; tenantId: string }
  | { kind: 'message'; tenantId: string; type: BillingMessageType; payment?: TenantPaymentDto };

/** Debe algo que ya venció, o está suspendido y debe: lo primero que hay que atender. */
const isOverdue = (r: TenantBillingDto) => r.status === 'VENCIDO' || (!r.isActive && r.unpaid.length > 0);

/**
 * Pestaña Cobros de /admin. Cada fila tiene lo de todos los días: WhatsApp abre la vista previa
 * del mensaje (arranca en el que corresponde) y Pagó abre la confirmación ya llena. Nada se
 * registra ni se envía con un solo clic. Lo demás va en el menú.
 */
export function BillingSection({ rows, loading, onRowChange, onActiveChange }: {
  rows: TenantBillingDto[] | null;
  loading: boolean;
  onRowChange: (row: TenantBillingDto) => void;
  onActiveChange: (tenantId: string, isActive: boolean) => void;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [suspending, setSuspending] = useState(false);
  // La ficha queda abierta debajo de los modales de mensaje, pago o suspensión.
  const [detailId, setDetailId] = useState<string | null>(null);
  const [historyKey, setHistoryKey] = useState(0);
  const [sessionMessages, setSessionMessages] = useState<{ tenantId: string; message: TenantBillingMessageDto }[]>([]);

  if (loading || rows === null) {
    return <div className="space-y-3"><Skeleton variant="card" /><Skeleton variant="card" /></div>;
  }
  if (rows.length === 0) {
    return (
      <div className="space-y-6">
        <EmptyState icon="dollar" title="Todavía no hay negocios" description="Créalos en la pestaña Negocios." />
        <DeletedTenants />
      </div>
    );
  }

  const byName = (a: TenantBillingDto, b: TenantBillingDto) => a.tenantName.localeCompare(b.tenantName, 'es');
  const overdue  = rows.filter(isOverdue).sort((a, b) => b.owedBs - a.owedBs || byName(a, b));
  const upcoming = rows.filter((r) => !isOverdue(r) && r.status === 'PENDIENTE').sort(byName);
  const paid     = rows.filter((r) => !isOverdue(r) && r.status === 'AL_DIA').sort(byName);
  const unset    = rows.filter((r) => r.status === 'SIN_CONFIGURAR').sort(byName);
  const owed = rows.reduce((sum, r) => sum + r.owedBs, 0);
  const close = () => setDialog(null);
  const dialogRow = dialog ? rows.find((r) => r.tenantId === dialog.tenantId) ?? null : null;
  const detailRow = detailId ? rows.find((r) => r.tenantId === detailId) ?? null : null;

  /** Anota el mensaje abierto: la lista y la ficha lo muestran como enviado. */
  const logSent = (tenantId: string, type: BillingMessageType, period: BillingPeriod | undefined) => {
    adminApi.logBillingMessage(tenantId, { type, periodYear: period?.year, periodMonth: period?.month })
      .then((m) => {
        setSessionMessages((prev) => [{ tenantId, message: m }, ...prev]);
        const current = rows.find((r) => r.tenantId === tenantId);
        if (current) onRowChange({ ...current, lastMessage: m });
      })
      // Anotarlo es secundario: el mensaje ya se abrió, no se interrumpe al admin.
      .catch(() => toast.error('El mensaje se abrió, pero no quedó anotado en la ficha'));
  };
  const openMessage = (row: TenantBillingDto, type: BillingMessageType = suggestedMessage(row), payment?: TenantPaymentDto) =>
    setDialog({ kind: 'message', tenantId: row.tenantId, type, payment });

  /** Aviso del pago con la confirmación lista para enviar y un "Deshacer" por si fue un error. */
  const announcePayment = (before: TenantBillingDto, result: RegisterTenantPaymentResponse) => {
    const { billing, payment, reactivated } = result;
    const period = periodLabel({ year: payment.periodYear, month: payment.periodMonth });
    toast((t) => (
      <div className="flex flex-col gap-2">
        <p className="text-body">
          <span className="font-semibold">{before.tenantName}</span> pagó {period}{reactivated ? ' y está activo de nuevo' : ''}.
        </p>
        <div className="flex gap-2">
          <Button size="sm" variant="success" onClick={() => { toast.dismiss(t.id); openMessage(billing, 'RENOVACION', payment); }}>
            <Icon name="chat" size={14} /> Enviar confirmación
          </Button>
          <Button size="sm" variant="ghost" onClick={() => { toast.dismiss(t.id); void undoPayment(before, payment.id, reactivated); }}>
            Deshacer
          </Button>
        </div>
      </div>
    ), { duration: 10000 });
  };

  const undoPayment = async (before: TenantBillingDto, paymentId: string, reactivated: boolean) => {
    try {
      onRowChange(await adminApi.deletePayment(before.tenantId, paymentId));
      setHistoryKey((k) => k + 1);
      if (reactivated) {
        const t = await adminApi.toggleTenant(before.tenantId);
        onActiveChange(before.tenantId, t.isActive);
      }
      toast.success('Pago deshecho');
    } catch (err) {
      handleApiError(err, 'No se pudo deshacer el pago');
    }
  };

  const pay = async (row: TenantBillingDto, data: Parameters<typeof adminApi.registerPayment>[1]) => {
    try {
      const result = await adminApi.registerPayment(row.tenantId, data);
      onRowChange(result.billing);
      if (result.reactivated) onActiveChange(row.tenantId, true);
      setHistoryKey((k) => k + 1);
      close();
      announcePayment(row, result);
    } catch (err) {
      handleApiError(err, 'No se pudo registrar el pago');
    }
  };

  const saveConfig = async (row: TenantBillingDto, data: UpdateTenantBillingRequest) => {
    try {
      onRowChange(await adminApi.updateBilling(row.tenantId, data));
      close();
      toast.success('Guardado');
    } catch (err) {
      handleApiError(err, 'No se pudieron guardar los datos de cobro');
    }
  };

  const suspend = async (row: TenantBillingDto) => {
    setSuspending(true);
    try {
      const t = await adminApi.toggleTenant(row.tenantId);
      onActiveChange(row.tenantId, t.isActive);
      toast.success(`${row.tenantName} quedó suspendido`);
      // Lo siguiente es avisarle: la vista previa queda abierta con el mensaje de suspensión.
      openMessage({ ...row, isActive: t.isActive }, 'SUSPENDIDO');
    } catch (err) {
      handleApiError(err, 'No se pudo suspender el negocio');
    } finally {
      setSuspending(false);
    }
  };

  const actions = (row: TenantBillingDto) => (
    <RowActions
      row={row}
      onMessage={() => openMessage(row)}
      onDetail={() => setDetailId(row.tenantId)}
      onDialog={(kind) => setDialog({ kind, tenantId: row.tenantId })}
    />
  );
  const openDetail = (row: TenantBillingDto) => () => setDetailId(row.tenantId);

  return (
    <>
      <p className="mb-5 text-body text-soft">
        Por cobrar: <span className="font-semibold text-main tabular-nums">{bs(owed)}</span>.
        {overdue.length > 0 && <> {overdue.length === 1 ? '1 vencido' : `${overdue.length} vencidos`}.</>}
      </p>

      <div className="space-y-6">
        {overdue.length > 0 && (
          <Group title="Vencidos" count={overdue.length}>
            {overdue.map((r) => (
              <Row key={r.tenantId} row={r} onOpen={openDetail(r)} detail={overdueDetail(r)} amount={`Debe ${bs(r.overdueBs || r.owedBs)}`} warn>
                {actions(r)}
              </Row>
            ))}
          </Group>
        )}

        {upcoming.length > 0 && (
          <Group title="Por vencer" count={upcoming.length}>
            {upcoming.map((r) => (
              <Row key={r.tenantId} row={r} onOpen={openDetail(r)} detail={withLastMessage(r, bs(r.monthlyAmountBs))} amount={`Vence el ${dueDateLabel(r.unpaid[0], r.dueDay)}`}>
                {actions(r)}
              </Row>
            ))}
          </Group>
        )}

        {paid.length > 0 && (
          <Group title="Al día" count={paid.length} collapsible defaultOpen={overdue.length + upcoming.length === 0}>
            {paid.map((r) => (
              <Row
                key={r.tenantId}
                row={r}
                onOpen={openDetail(r)}
                detail={r.lastPayment ? `Pagó ${periodLabel({ year: r.lastPayment.periodYear, month: r.lastPayment.periodMonth })}` : 'Sin deuda'}
                amount={bs(r.monthlyAmountBs)}
              >
                {actions(r)}
              </Row>
            ))}
          </Group>
        )}

        {unset.length > 0 && (
          <Group title="Sin configurar" count={unset.length} collapsible defaultOpen={rows.length === unset.length}>
            {unset.map((r) => (
              <Row key={r.tenantId} row={r} onOpen={openDetail(r)} detail={`Plan: ${bs(r.planPriceBs)} al mes`}>
                <Button size="sm" variant="secondary" onClick={() => setDialog({ kind: 'config', tenantId: r.tenantId })}>Configurar</Button>
              </Row>
            ))}
          </Group>
        )}

        <DeletedTenants />
      </div>

      {detailRow && (
        <BillingDetailModal
          row={detailRow}
          refreshKey={historyKey}
          sessionMessages={sessionMessages.filter((m) => m.tenantId === detailRow.tenantId).map((m) => m.message)}
          onClose={() => setDetailId(null)}
          onMessage={(type, payment) => openMessage(detailRow, type, payment)}
          onPay={() => setDialog({ kind: 'pay', tenantId: detailRow.tenantId })}
          onSuspend={() => setDialog({ kind: 'suspend', tenantId: detailRow.tenantId })}
          onConfig={() => setDialog({ kind: 'config', tenantId: detailRow.tenantId })}
          onRowChange={onRowChange}
        />
      )}
      {dialog?.kind === 'message' && dialogRow && (
        <BillingMessageModal
          key={`${dialog.type}-${dialog.payment?.id ?? ''}`}
          row={dialogRow}
          initialType={dialog.type}
          payment={dialog.payment}
          onClose={close}
          onNeedWhatsapp={() => setDialog({ kind: 'config', tenantId: dialogRow.tenantId })}
          onSent={(type, period) => logSent(dialogRow.tenantId, type, period)}
        />
      )}
      {dialog?.kind === 'pay' && dialogRow && (
        <RegisterPaymentModal row={dialogRow} onClose={close} onSubmit={(data) => pay(dialogRow, data)} />
      )}
      {dialog?.kind === 'config' && dialogRow && (
        <BillingConfigModal row={dialogRow} onClose={close} onSubmit={(data) => saveConfig(dialogRow, data)} />
      )}
      <ConfirmModal
        isOpen={dialog?.kind === 'suspend'}
        onClose={close}
        onConfirm={async () => { if (dialogRow) await suspend(dialogRow); }}
        loading={suspending}
        variant="danger"
        title={dialogRow ? `Suspender ${dialogRow.tenantName}` : ''}
        message={dialogRow ? `Debe ${bs(dialogRow.overdueBs || dialogRow.owedBs)}. Nadie del negocio podrá entrar hasta que registres su pago.` : ''}
        confirmLabel="Suspender"
        cancelLabel="Volver"
      />
    </>
  );
}

/** Lo que pagaron los negocios que ya se eliminaron: es ingreso, no se borra con ellos. */
function DeletedTenants() {
  const [items, setItems] = useState<DeletedTenantDto[]>([]);
  useEffect(() => {
    let alive = true;
    adminApi.getDeletedTenants()
      .then((d) => { if (alive) setItems(d); })
      .catch((err) => handleApiError(err, 'No se pudieron cargar los pagos de negocios eliminados'));
    return () => { alive = false; };
  }, []);

  if (items.length === 0) return null;
  return (
    <Group title="Negocios eliminados" count={items.length} collapsible defaultOpen={false}>
      {items.map((d) => (
        <li key={`${d.deletedAt} ${d.tenantName}`} className="flex items-baseline justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="break-words text-body font-semibold text-main">{d.tenantName}</p>
            <p className="text-caption text-muted">
              Eliminado el {formatBoliviaDayMonth(d.deletedAt)}. Pagó {periodsLabel(d.payments.map((p) => ({ year: p.periodYear, month: p.periodMonth })))}.
            </p>
          </div>
          <span className="shrink-0 text-label font-semibold tabular-nums text-soft">{bs(d.totalBs)}</span>
        </li>
      ))}
    </Group>
  );
}

function Group({ title, count, collapsible = false, defaultOpen = true, children }: {
  title: string;
  count: number;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const heading = <>{title} <span className="font-normal text-muted">({count})</span></>;
  return (
    <section>
      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mb-2 flex items-center gap-1 text-label font-semibold text-soft hover:text-main"
        >
          <Icon name={open ? 'chevron-down' : 'chevron-right'} size={16} />
          {heading}
        </button>
      ) : (
        <h3 className="mb-2 text-label font-semibold text-soft">{heading}</h3>
      )}
      {open && (
        <ul className="overflow-hidden rounded-card border border-line bg-surface-card shadow-raised divide-y divide-line">
          {children}
        </ul>
      )}
    </section>
  );
}

function Row({ row, onOpen, detail, amount, warn = false, children }: {
  row: TenantBillingDto;
  onOpen: () => void;
  detail: string;
  amount?: string;
  warn?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      <button
        type="button"
        onClick={onOpen}
        title="Ver ficha"
        className="flex min-w-0 flex-1 items-center gap-3 rounded-control text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60"
      >
        <Avatar name={row.tenantName} square tone={row.isActive ? 'brand' : 'muted'} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-body font-semibold text-main hover:underline">{row.tenantName}</span>
            {!row.isActive && <Badge variant="error" dot>Suspendido</Badge>}
          </span>
          <span className="block text-caption text-muted">{detail}</span>
        </span>
      </button>
      {amount && (
        <span className={`text-label font-semibold tabular-nums ${warn ? 'text-warning-text' : 'text-soft'}`}>
          {amount}
        </span>
      )}
      <div className="flex w-full items-center justify-end gap-2 sm:w-auto">{children}</div>
    </li>
  );
}

function RowActions({ row, onMessage, onDetail, onDialog }: {
  row: TenantBillingDto;
  onMessage: () => void;
  onDetail: () => void;
  onDialog: (kind: 'pay' | 'config' | 'suspend') => void;
}) {
  return (
    <>
      <Button size="sm" variant="success" onClick={onMessage}>
        <Icon name="chat" size={14} /> WhatsApp
      </Button>
      <Button size="sm" variant="secondary" onClick={() => onDialog('pay')}>
        <Icon name="check" size={14} /> Pagó
      </Button>
      <ActionMenu
        label={`Más acciones de ${row.tenantName}`}
        items={[
          { label: 'Ver ficha', icon: 'document', onSelect: onDetail },
          { label: 'Datos de cobro', icon: 'edit', onSelect: () => onDialog('config') },
          ...(row.isActive && row.status === 'VENCIDO'
            ? [{ label: 'Suspender', icon: 'ban' as const, onSelect: () => onDialog('suspend'), danger: true }]
            : []),
        ]}
      />
    </>
  );
}

/** "Recordatorio enviado el 20 de noviembre", si el último mensaje es de lo que debe ahora. */
function lastMessageNote(r: TenantBillingDto): string | null {
  const m = r.lastMessage;
  const focus = r.overdue[0] ?? r.unpaid[0];
  if (!m || !focus || m.periodYear !== focus.year || m.periodMonth !== focus.month) return null;
  return `${BILLING_MESSAGE_LABELS[m.type]} enviado el ${formatBoliviaDayMonth(m.sentAt)}`;
}

function withLastMessage(r: TenantBillingDto, base: string): string {
  const note = lastMessageNote(r);
  return note ? `${base}. ${note}.` : base;
}

/** "Noviembre 2026 vencido. Diciembre 2026 por vencer." */
function overdueDetail(r: TenantBillingDto): string {
  const pending = r.unpaid.filter((u) => !r.overdue.some((o) => o.year === u.year && o.month === u.month));
  const parts = [
    r.overdue.length > 0 ? `${periodsLabel(r.overdue)} vencido` : periodsLabel(r.unpaid),
    pending.length > 0 && r.overdue.length > 0 ? `${periodsLabel(pending)} por vencer` : '',
  ].filter(Boolean).join('. ');
  return withLastMessage(r, parts);
}
