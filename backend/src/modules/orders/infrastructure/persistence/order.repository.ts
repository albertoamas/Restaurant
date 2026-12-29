import { Injectable } from '@nestjs/common';
import {
  BranchDailySeriesItemDto,
  BranchReportDto,
  CashierReportDto,
  DailySeriesItemDto,
  DayHourDataDto,
  HourlyDataDto,
  OrderStatus,
  OrderType,
  PaymentMethod,
  TopCategoryDto,
  TopCustomerDto,
  TopProductDto,
} from '@pos/shared';
import { BOLIVIA_OFFSET, BOLIVIA_TZ } from '@pos/shared';
import { Order } from '../../domain/entities/order.entity';
import { OrderItem } from '../../domain/entities/order-item.entity';
import { OrderPayment } from '../../domain/entities/order-payment.entity';
import {
  DailyReportResult,
  OrderFilters,
  OrderRepositoryPort,
  OrderSnapshot,
} from '../../domain/ports/order-repository.port';
import { orderSequencePeriod } from '../../domain/order-sequence-period';
import { PrismaService } from '../../../prisma/prisma.service';
import { Prisma } from '@prisma/client';

type OrderWithRelations = Prisma.OrderGetPayload<{
  include: { items: true; customer: true; payments: true };
}>;

function toDomain(row: OrderWithRelations): Order {
  const items = row.items.map((item) =>
    OrderItem.reconstitute({
      id: item.id,
      orderId: item.orderId,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      subtotal: Number(item.subtotal),
      options: item.options,
    }),
  );

  const payments = row.payments.map(
    (p) =>
      new OrderPayment({
        id:       p.id,
        orderId:  p.orderId,
        tenantId: p.tenantId,
        method:   p.method as PaymentMethod,
        amount:   Number(p.amount),
      }),
  );

  return Order.reconstitute({
    id:            row.id,
    tenantId:      row.tenantId,
    branchId:      row.branchId,
    orderNumber:   row.orderNumber,
    type:          row.type as OrderType,
    status:        row.status as OrderStatus,
    paymentMethod: (row.paymentMethod as PaymentMethod) ?? null,
    payments,
    items,
    subtotal:   Number(row.subtotal),
    total:      Number(row.total),
    notes:      row.notes,
    createdBy:  row.createdBy,
    customerId: row.customerId ?? null,
    customer:   row.customer
      ? { id: row.customer.id, name: row.customer.name, phone: row.customer.phone ?? null }
      : null,
    cancellation: row.cancelledAt && row.cancelledBy
      ? { by: row.cancelledBy, byName: row.cancelledByName, at: row.cancelledAt, reason: row.cancelReason }
      : null,
    createdAt:  row.createdAt,
    updatedAt:  row.updatedAt,
  });
}

const INCLUDE_ALL = { items: true, customer: true, payments: true } as const;

@Injectable()
export class OrderRepository implements OrderRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async create(order: Order, requestKey?: string): Promise<{ order: Order; created: boolean }> {
    try {
      return { order: await this.insert(order, requestKey), created: true };
    } catch (error) {
      // Dos envíos simultáneos de la misma venta: gana el primero y el segundo recibe ese pedido.
      const duplicated = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
      const existing = duplicated && requestKey ? await this.findByRequestKey(order.tenantId, requestKey) : null;
      if (!existing) throw error;
      return { order: existing, created: false };
    }
  }

  async findByRequestKey(tenantId: string, requestKey: string): Promise<Order | null> {
    const row = await this.prisma.order.findUnique({
      where:   { tenantId_requestKey: { tenantId, requestKey } },
      include: INCLUDE_ALL,
    });
    return row ? toDomain(row) : null;
  }

  private async insert(order: Order, requestKey?: string): Promise<Order> {
    const row = await this.prisma.order.create({
      data: {
        requestKey:    requestKey ?? null,
        id:            order.id,
        tenantId:      order.tenantId,
        branchId:      order.branchId,
        orderNumber:   order.orderNumber,
        type:          order.type,
        status:        order.status,
        paymentMethod: order.paymentMethod,
        subtotal:      order.subtotal,
        total:         order.total,
        notes:         order.notes,
        createdBy:     order.createdBy,
        customerId:    order.customerId ?? null,
        createdAt:     order.createdAt,
        updatedAt:     order.updatedAt,
        items: {
          create: order.items.map((item) => ({
            id:          item.id,
            productId:   item.productId,
            productName: item.productName,
            quantity:    item.quantity,
            unitPrice:   item.unitPrice,
            subtotal:    item.subtotal,
            options:     item.options,
          })),
        },
        payments: {
          create: order.payments.map((p) => ({
            id:       p.id,
            tenantId: p.tenantId,
            method:   p.method,
            amount:   p.amount,
          })),
        },
      },
      include: INCLUDE_ALL,
    });
    return toDomain(row);
  }

  async updateStatus(
    id: string,
    tenantId: string,
    from: OrderStatus,
    to: OrderStatus,
    cancellation?: { by: string; reason: string | null },
  ): Promise<Order | null> {
    const row = await this.prisma.$transaction(async (tx) => {
      const user = cancellation
        ? await tx.user.findFirst({ where: { id: cancellation.by, tenantId }, select: { name: true } })
        : null;
      const now = new Date();
      const { count } = await tx.order.updateMany({
        where: { id, tenantId, status: from },
        data: {
          status:    to,
          updatedAt: now,
          ...(cancellation ? {
            cancelledBy:     cancellation.by,
            cancelledByName: user?.name ?? null,
            cancelledAt:     now,
            cancelReason:    cancellation.reason,
          } : {}),
        },
      });
      if (count === 0) return null;
      return tx.order.findFirstOrThrow({ where: { id, tenantId }, include: INCLUDE_ALL });
    });
    return row ? toDomain(row) : null;
  }

  async update(order: Order): Promise<Order> {
    const row = await this.prisma.$transaction(async (tx) => {
      // Sync payment method on the single payment row so reports stay accurate
      if (order.paymentMethod && order.payments.length === 1) {
        await tx.orderPayment.update({
          where: { id: order.payments[0].id },
          data:  { method: order.paymentMethod },
        });
      }

      return tx.order.update({
        where: { id: order.id },
        data: {
          type:          order.type,
          notes:         order.notes,
          customerId:    order.customerId ?? null,
          // Sin método no se escribe nada: borrarlo pisaría un cobro que entró mientras se editaba.
          paymentMethod: order.paymentMethod ?? undefined,
          updatedAt:     order.updatedAt,
        },
        include: INCLUDE_ALL,
      });
    });
    return toDomain(row);
  }

  async registerPayments(
    orderId: string,
    tenantId: string,
    payments: { id: string; method: PaymentMethod; amount: number }[],
    dominantMethod: PaymentMethod,
    expectedTotal: number,
  ): Promise<Order | null> {
    const row = await this.prisma.$transaction(async (tx) => {
      // Serialize payment attempts for this order. The use-case performs an early
      // validation for a useful response, but only this row lock can make the
      // unpaid -> paid transition safe when two requests arrive concurrently.
      await tx.$executeRaw`
        SELECT id
        FROM orders
        WHERE id = ${orderId} AND tenant_id = ${tenantId}
        FOR UPDATE
      `;

      const current = await tx.order.findFirst({
        where: { id: orderId, tenantId },
        select: {
          status: true,
          total: true,
          paymentMethod: true,
          _count: { select: { payments: true } },
        },
      });

      if (!current || current.paymentMethod !== null || current._count.payments > 0) {
        return null;
      }
      // Anulado o con productos nuevos desde que se validó el monto: no se cobra a ciegas.
      if (current.status === OrderStatus.CANCELLED || Number(current.total) !== expectedTotal) {
        return null;
      }

      await tx.orderPayment.createMany({
        data: payments.map((p) => ({
          id:       p.id,
          orderId,
          tenantId,
          method:   p.method,
          amount:   p.amount,
        })),
      });
      await tx.order.update({
        where: { id: orderId },
        data:  { paymentMethod: dominantMethod, updatedAt: new Date() },
      });
      return tx.order.findFirstOrThrow({
        where:   { id: orderId },
        include: INCLUDE_ALL,
      });
    });
    return row ? toDomain(row) : null;
  }

  async addItems(
    orderId: string,
    tenantId: string,
    mergedItems: OrderItem[],
    newTotal: number,
    seen: OrderSnapshot,
    payment?: { id: string; method: PaymentMethod; amount: number },
    newDominantMethod?: PaymentMethod,
  ): Promise<Order | null> {
    const row = await this.prisma.$transaction(async (tx) => {
      // `mergedItems` se calculó sobre el pedido que vio el caso de uso. Con la fila bloqueada se
      // comprueba que sigue igual; si otro equipo lo cambió, se recalcula en vez de pisarlo.
      await tx.$executeRaw`SELECT id FROM orders WHERE id = ${orderId} AND tenant_id = ${tenantId} FOR UPDATE`;
      const current = await tx.order.findFirst({
        where:  { id: orderId, tenantId },
        select: { status: true, total: true, updatedAt: true, _count: { select: { payments: true } } },
      });
      if (
        !current
        || current.status !== seen.status
        || Number(current.total) !== seen.total
        || current._count.payments !== seen.payments
        || current.updatedAt.getTime() !== seen.updatedAt.getTime()
      ) {
        return null;
      }

      // Upsert each item: update quantity+subtotal if exists, create if new
      for (const item of mergedItems) {
        const existing = await tx.orderItem.findUnique({ where: { id: item.id } });
        if (existing) {
          await tx.orderItem.update({
            where: { id: item.id },
            data:  { quantity: item.quantity, subtotal: item.subtotal },
          });
        } else {
          await tx.orderItem.create({
            data: {
              id:          item.id,
              orderId,
              productId:   item.productId,
              productName: item.productName,
              quantity:    item.quantity,
              unitPrice:   item.unitPrice,
              subtotal:    item.subtotal,
              options:     item.options,
            },
          });
        }
      }

      // Add extra payment if provided (order was already paid)
      if (payment) {
        await tx.orderPayment.create({
          data: {
            id:       payment.id,
            orderId,
            tenantId,
            method:   payment.method,
            amount:   payment.amount,
          },
        });
      }

      // Update order total, subtotal, updatedAt, and dominant method if changed
      await tx.order.update({
        where: { id: orderId },
        data: {
          subtotal:      newTotal,
          total:         newTotal,
          updatedAt:     new Date(),
          ...(newDominantMethod ? { paymentMethod: newDominantMethod } : {}),
        },
      });

      return tx.order.findFirstOrThrow({
        where:   { id: orderId, tenantId },
        include: INCLUDE_ALL,
      });
    });
    return row ? toDomain(row) : null;
  }

  async findById(id: string, tenantId: string): Promise<Order | null> {
    const row = await this.prisma.order.findFirst({
      where:   { id, tenantId },
      include: INCLUDE_ALL,
    });
    return row ? toDomain(row) : null;
  }


  async findAll(tenantId: string, filters: OrderFilters = {}): Promise<{ data: Order[]; total: number }> {
    const { date, status, branchId } = filters;
    const limit = Math.min(filters.limit ?? 50, 200);
    const skip  = ((filters.page ?? 1) - 1) * limit;

    const where: Prisma.OrderWhereInput = { tenantId };

    if (branchId)            where.branchId   = branchId;
    if (status)              where.status      = status;
    if (filters.customerId)  where.customerId  = filters.customerId;
    if (filters.state) {
      const closed: Prisma.OrderWhereInput = {
        OR: [
          { status: OrderStatus.CANCELLED },
          { status: OrderStatus.DELIVERED, payments: { some: {} } },
        ],
      };
      // En AND: la búsqueda de abajo usa `where.OR`.
      where.AND = filters.state === 'closed' ? closed : { NOT: closed };
    }
    if (filters.from && filters.to) {
      where.createdAt = { gte: new Date(filters.from), lte: new Date(filters.to) };
    } else if (date) {
      // Límites en hora Bolivia: medianoche local → UTC+4h
      const start = new Date(`${date}T00:00:00${BOLIVIA_OFFSET}`);
      const end   = new Date(`${date}T23:59:59.999${BOLIVIA_OFFSET}`);
      where.createdAt = { gte: start, lte: end };
    }
    if (filters.q) {
      const num = parseInt(filters.q, 10);
      const conditions: Prisma.OrderWhereInput[] = [
        { customer: { name: { contains: filters.q, mode: 'insensitive' } } },
      ];
      if (!isNaN(num)) conditions.push({ orderNumber: num });
      where.OR = conditions;
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: INCLUDE_ALL,
        // El id desempata: sin él, dos pedidos del mismo instante podrían repetirse entre páginas.
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return { data: rows.map(toDomain), total };
  }

  async getNextOrderNumber(tenantId: string, branchId: string, boliviaDateStr: string, resetPeriod = 'DAILY'): Promise<number> {
    const period = orderSequencePeriod(boliviaDateStr, resetPeriod);

    // INSERT atómico: si el periodo no existe → last_number = 1 (primer pedido del periodo)
    //                  si ya existe           → incrementa last_number en 1
    // El RETURNING devuelve el valor DESPUÉS del update, en un único round-trip.
    // Esto es seguro bajo concurrencia total: PostgreSQL serializa el UPDATE dentro
    // del ON CONFLICT, imposibilitando que dos requests lean el mismo valor.
    const result = await this.prisma.$queryRaw<[{ last_number: number }]>`
      INSERT INTO branch_order_sequences (tenant_id, branch_id, period, last_number)
      VALUES (${tenantId}, ${branchId}, ${period}, 1)
      ON CONFLICT (tenant_id, branch_id, period)
      DO UPDATE SET last_number = branch_order_sequences.last_number + 1
      RETURNING last_number`;

    return result[0].last_number;
  }

  async getDailyReport(tenantId: string, date: string, branchId?: string | null): Promise<DailyReportResult> {
    const branchFilter = branchId
      ? Prisma.sql`AND o.branch_id = ${branchId}`
      : Prisma.sql``;

    const result = await this.prisma.$queryRaw<[Record<string, unknown>]>`
      WITH filtered_orders AS (
        SELECT o.id, o.total, o.type,
          NOT EXISTS (
            SELECT 1 FROM order_payments op
            WHERE op.order_id = o.id AND op.method != ${PaymentMethod.CORTESIA}
          ) AS is_courtesy
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          ${branchFilter}
          AND DATE(o.created_at::timestamptz AT TIME ZONE ${BOLIVIA_TZ}) = ${date}::date
          AND o.status != ${OrderStatus.CANCELLED}
          AND EXISTS (SELECT 1 FROM order_payments op2 WHERE op2.order_id = o.id)
      ),
      order_stats AS (
        SELECT
          COALESCE(SUM(CASE WHEN NOT is_courtesy THEN total ELSE 0 END), 0)                                                   AS "totalSales",
          COUNT(CASE WHEN NOT is_courtesy THEN 1 END)                                                                          AS "orderCount",
          COALESCE(AVG(CASE WHEN NOT is_courtesy THEN total END), 0)                                                           AS "averageTicket",
          COALESCE(SUM(CASE WHEN type = ${OrderType.DINE_IN}  AND NOT is_courtesy THEN 1 ELSE 0 END), 0) AS "dineInCount",
          COALESCE(SUM(CASE WHEN type = ${OrderType.TAKEOUT}  AND NOT is_courtesy THEN 1 ELSE 0 END), 0) AS "takeoutCount",
          COALESCE(SUM(CASE WHEN type = ${OrderType.DELIVERY} AND NOT is_courtesy THEN 1 ELSE 0 END), 0) AS "deliveryCount"
        FROM filtered_orders
      ),
      payment_stats AS (
        SELECT
          COALESCE(SUM(CASE WHEN op.method = ${PaymentMethod.CASH}     THEN op.amount ELSE 0 END), 0) AS "cashSales",
          COALESCE(SUM(CASE WHEN op.method = ${PaymentMethod.QR}       THEN op.amount ELSE 0 END), 0) AS "qrSales",
          COALESCE(SUM(CASE WHEN op.method = ${PaymentMethod.TRANSFER} THEN op.amount ELSE 0 END), 0) AS "transferSales",
          COALESCE(SUM(CASE WHEN op.method = ${PaymentMethod.CORTESIA} THEN op.amount ELSE 0 END), 0) AS "courtesySales"
        FROM order_payments op
        WHERE op.order_id IN (SELECT id FROM filtered_orders)
      )
      SELECT os.*, ps.*
      FROM order_stats os, payment_stats ps`;

    return this.mapReport(result[0] ?? {});
  }

  async getReportByRange(
    tenantId: string,
    branchId: string | null,
    from: string,
    to: string,
    createdBy?: string,
  ): Promise<DailyReportResult> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);

    const branchFilter = branchId
      ? Prisma.sql`AND o.branch_id = ${branchId}`
      : Prisma.sql``;
    const createdByFilter = createdBy
      ? Prisma.sql`AND o.created_by = ${createdBy}`
      : Prisma.sql``;

    const result = await this.prisma.$queryRaw<[Record<string, unknown>]>`
      WITH filtered_orders AS (
        SELECT o.id, o.total, o.type,
          NOT EXISTS (
            SELECT 1 FROM order_payments op
            WHERE op.order_id = o.id AND op.method != ${PaymentMethod.CORTESIA}
          ) AS is_courtesy
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          ${branchFilter}
          ${createdByFilter}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
          AND EXISTS (SELECT 1 FROM order_payments op2 WHERE op2.order_id = o.id)
      ),
      order_stats AS (
        SELECT
          COALESCE(SUM(CASE WHEN NOT is_courtesy THEN total ELSE 0 END), 0)                                                   AS "totalSales",
          COUNT(CASE WHEN NOT is_courtesy THEN 1 END)                                                                          AS "orderCount",
          COALESCE(AVG(CASE WHEN NOT is_courtesy THEN total END), 0)                                                           AS "averageTicket",
          COALESCE(SUM(CASE WHEN type = ${OrderType.DINE_IN}  AND NOT is_courtesy THEN 1 ELSE 0 END), 0) AS "dineInCount",
          COALESCE(SUM(CASE WHEN type = ${OrderType.TAKEOUT}  AND NOT is_courtesy THEN 1 ELSE 0 END), 0) AS "takeoutCount",
          COALESCE(SUM(CASE WHEN type = ${OrderType.DELIVERY} AND NOT is_courtesy THEN 1 ELSE 0 END), 0) AS "deliveryCount"
        FROM filtered_orders
      ),
      payment_stats AS (
        SELECT
          COALESCE(SUM(CASE WHEN op.method = ${PaymentMethod.CASH}     THEN op.amount ELSE 0 END), 0) AS "cashSales",
          COALESCE(SUM(CASE WHEN op.method = ${PaymentMethod.QR}       THEN op.amount ELSE 0 END), 0) AS "qrSales",
          COALESCE(SUM(CASE WHEN op.method = ${PaymentMethod.TRANSFER} THEN op.amount ELSE 0 END), 0) AS "transferSales",
          COALESCE(SUM(CASE WHEN op.method = ${PaymentMethod.CORTESIA} THEN op.amount ELSE 0 END), 0) AS "courtesySales"
        FROM order_payments op
        WHERE op.order_id IN (SELECT id FROM filtered_orders)
      )
      SELECT os.*, ps.*
      FROM order_stats os, payment_stats ps`;

    return this.mapReport(result[0] ?? {});
  }

  async getTopProducts(
    tenantId: string,
    branchId: string | null,
    from: string,
    to: string,
    categoryId?: string,
    limit = 20,
  ): Promise<TopProductDto[]> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);

    type RawRow = {
      productId: string;
      productName: string;
      categoryId: string | null;
      categoryName: string | null;
      totalQuantity: bigint;
      totalRevenue: unknown;
    };

    let rows: RawRow[];

    if (branchId && categoryId) {
      rows = await this.prisma.$queryRaw<RawRow[]>`
        SELECT oi.product_id AS "productId", oi.product_name AS "productName",
               c.id AS "categoryId", c.name AS "categoryName",
               SUM(oi.quantity)::bigint AS "totalQuantity",
               SUM(oi.subtotal) AS "totalRevenue"
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        LEFT JOIN products p ON p.id = oi.product_id
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE o.tenant_id = ${tenantId}
          AND o.branch_id = ${branchId}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
          AND c.id = ${categoryId}
        GROUP BY oi.product_id, oi.product_name, c.id, c.name
        ORDER BY "totalQuantity" DESC
        LIMIT ${limit}`;
    } else if (branchId) {
      rows = await this.prisma.$queryRaw<RawRow[]>`
        SELECT oi.product_id AS "productId", oi.product_name AS "productName",
               c.id AS "categoryId", c.name AS "categoryName",
               SUM(oi.quantity)::bigint AS "totalQuantity",
               SUM(oi.subtotal) AS "totalRevenue"
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        LEFT JOIN products p ON p.id = oi.product_id
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE o.tenant_id = ${tenantId}
          AND o.branch_id = ${branchId}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
        GROUP BY oi.product_id, oi.product_name, c.id, c.name
        ORDER BY "totalQuantity" DESC
        LIMIT ${limit}`;
    } else if (categoryId) {
      rows = await this.prisma.$queryRaw<RawRow[]>`
        SELECT oi.product_id AS "productId", oi.product_name AS "productName",
               c.id AS "categoryId", c.name AS "categoryName",
               SUM(oi.quantity)::bigint AS "totalQuantity",
               SUM(oi.subtotal) AS "totalRevenue"
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        LEFT JOIN products p ON p.id = oi.product_id
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE o.tenant_id = ${tenantId}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
          AND c.id = ${categoryId}
        GROUP BY oi.product_id, oi.product_name, c.id, c.name
        ORDER BY "totalQuantity" DESC
        LIMIT ${limit}`;
    } else {
      rows = await this.prisma.$queryRaw<RawRow[]>`
        SELECT oi.product_id AS "productId", oi.product_name AS "productName",
               c.id AS "categoryId", c.name AS "categoryName",
               SUM(oi.quantity)::bigint AS "totalQuantity",
               SUM(oi.subtotal) AS "totalRevenue"
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        LEFT JOIN products p ON p.id = oi.product_id
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE o.tenant_id = ${tenantId}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
        GROUP BY oi.product_id, oi.product_name, c.id, c.name
        ORDER BY "totalQuantity" DESC
        LIMIT ${limit}`;
    }

    return rows.map((r) => ({
      productId:     r.productId,
      productName:   r.productName,
      categoryId:    r.categoryId ?? null,
      categoryName:  r.categoryName ?? null,
      totalQuantity: Number(r.totalQuantity),
      totalRevenue:  Number(r.totalRevenue),
    }));
  }

  async getTopCustomers(
    tenantId: string,
    branchId: string | null,
    from: string,
    to: string,
    limit = 20,
  ): Promise<TopCustomerDto[]> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);

    type RawRow = {
      customerId:    string;
      customerName:  string;
      customerPhone: string | null;
      orderCount:    bigint;
      totalSpent:    unknown;
    };

    // Una orden es "de cortesía" cuando TODOS sus pagos son CORTESIA.
    // Esas órdenes se excluyen del gasto real del cliente, igual que en los reportes de ventas.
    const branchFilter = branchId
      ? Prisma.sql`AND o.branch_id = ${branchId}`
      : Prisma.sql``;

    const rows = await this.prisma.$queryRaw<RawRow[]>`
      SELECT
        c.id          AS "customerId",
        c.name        AS "customerName",
        c.phone       AS "customerPhone",
        COUNT(o.id)::bigint                  AS "orderCount",
        COALESCE(SUM(o.total), 0)            AS "totalSpent"
      FROM customers c
      JOIN orders o ON o.customer_id = c.id
      WHERE o.tenant_id  = ${tenantId}
        AND c.tenant_id  = ${tenantId}
        ${branchFilter}
        AND o.created_at BETWEEN ${fromTs} AND ${toTs}
        AND o.status     != ${OrderStatus.CANCELLED}
        AND NOT (
          EXISTS     (SELECT 1 FROM order_payments op  WHERE op.order_id = o.id)
          AND NOT EXISTS (SELECT 1 FROM order_payments op2 WHERE op2.order_id = o.id AND op2.method != ${PaymentMethod.CORTESIA})
        )
      GROUP BY c.id, c.name, c.phone
      ORDER BY "totalSpent" DESC
      LIMIT ${limit}`;

    return rows.map((r) => ({
      customerId:    r.customerId,
      customerName:  r.customerName,
      customerPhone: r.customerPhone ?? null,
      orderCount:    Number(r.orderCount),
      totalSpent:    Number(r.totalSpent),
    }));
  }

  async getDailySeries(
    tenantId: string,
    branchId: string | null,
    from: string,
    to: string,
  ): Promise<DailySeriesItemDto[]> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);
    const branchFilter = branchId
      ? Prisma.sql`AND o.branch_id = ${branchId}`
      : Prisma.sql``;

    type RawRow = { date: string; totalSales: unknown; orderCount: bigint };
    const rows = await this.prisma.$queryRaw<RawRow[]>`
      WITH filtered_orders AS (
        SELECT o.id, o.total,
          DATE(o.created_at::timestamptz AT TIME ZONE ${BOLIVIA_TZ}) AS day,
          NOT EXISTS (
            SELECT 1 FROM order_payments op
            WHERE op.order_id = o.id AND op.method != ${PaymentMethod.CORTESIA}
          ) AS is_courtesy
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          ${branchFilter}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
          AND EXISTS (SELECT 1 FROM order_payments op2 WHERE op2.order_id = o.id)
      )
      SELECT
        day::text AS date,
        COALESCE(SUM(CASE WHEN NOT is_courtesy THEN total ELSE 0 END), 0) AS "totalSales",
        COUNT(CASE WHEN NOT is_courtesy THEN 1 END)::bigint AS "orderCount"
      FROM filtered_orders
      GROUP BY day
      ORDER BY day ASC`;

    return rows.map((r) => ({
      date:       r.date,
      totalSales: Number(r.totalSales),
      orderCount: Number(r.orderCount),
    }));
  }

  async getByCashier(
    tenantId: string,
    branchId: string | null,
    from: string,
    to: string,
  ): Promise<CashierReportDto[]> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);
    const branchFilter = branchId
      ? Prisma.sql`AND o.branch_id = ${branchId}`
      : Prisma.sql``;

    type RawRow = {
      userId:        string;
      userName:      string;
      orderCount:    bigint;
      totalSales:    unknown;
      averageTicket: unknown;
    };
    const rows = await this.prisma.$queryRaw<RawRow[]>`
      WITH filtered_orders AS (
        SELECT o.id, o.total, o.created_by,
          NOT EXISTS (
            SELECT 1 FROM order_payments op
            WHERE op.order_id = o.id AND op.method != ${PaymentMethod.CORTESIA}
          ) AS is_courtesy
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          ${branchFilter}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
          AND EXISTS (SELECT 1 FROM order_payments op2 WHERE op2.order_id = o.id)
      )
      SELECT
        fo.created_by AS "userId",
        COALESCE(u.name, fo.created_by) AS "userName",
        COUNT(CASE WHEN NOT fo.is_courtesy THEN 1 END)::bigint AS "orderCount",
        COALESCE(SUM(CASE WHEN NOT fo.is_courtesy THEN fo.total ELSE 0 END), 0) AS "totalSales",
        COALESCE(AVG(CASE WHEN NOT fo.is_courtesy THEN fo.total END), 0) AS "averageTicket"
      FROM filtered_orders fo
      LEFT JOIN users u ON u.id = fo.created_by AND u.tenant_id = ${tenantId}
      GROUP BY fo.created_by, u.name
      ORDER BY "totalSales" DESC`;

    return rows.map((r) => ({
      userId:        r.userId,
      userName:      r.userName,
      orderCount:    Number(r.orderCount),
      totalSales:    Number(r.totalSales),
      averageTicket: Number(r.averageTicket),
    }));
  }

  async getByBranch(tenantId: string, from: string, to: string): Promise<BranchReportDto[]> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);

    type RawRow = {
      branchId:      string;
      branchName:    string;
      orderCount:    bigint;
      totalSales:    unknown;
      totalExpenses: unknown;
    };

    // Se parte de `branches` para que una sucursal sin movimiento aparezca
    // igual con ceros: en una comparativa, la fila ausente se lee como un bug.
    // Se incluyen también las desactivadas que sí tuvieron movimiento en el
    // período: sus ventas cuentan en el total consolidado, así que omitirlas
    // haría que la suma de la tabla no cuadre con el encabezado del reporte.
    const rows = await this.prisma.$queryRaw<RawRow[]>`
      WITH sales AS (
        SELECT o.branch_id,
          COUNT(*)::bigint AS order_count,
          COALESCE(SUM(o.total), 0) AS total_sales
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
          AND EXISTS (SELECT 1 FROM order_payments op2 WHERE op2.order_id = o.id)
          AND EXISTS (
            SELECT 1 FROM order_payments op
            WHERE op.order_id = o.id AND op.method != ${PaymentMethod.CORTESIA}
          )
        GROUP BY o.branch_id
      ),
      spend AS (
        SELECT e.branch_id, COALESCE(SUM(e.amount), 0) AS total_expenses
        FROM expenses e
        WHERE e.tenant_id = ${tenantId}
          AND e.status = 'ACTIVE'
          AND e.expense_date BETWEEN ${fromTs} AND ${toTs}
        GROUP BY e.branch_id
      )
      SELECT
        b.id   AS "branchId",
        b.name AS "branchName",
        COALESCE(s.order_count, 0)::bigint AS "orderCount",
        COALESCE(s.total_sales, 0)         AS "totalSales",
        COALESCE(x.total_expenses, 0)      AS "totalExpenses"
      FROM branches b
      LEFT JOIN sales s ON s.branch_id = b.id
      LEFT JOIN spend x ON x.branch_id = b.id
      WHERE b.tenant_id = ${tenantId}
        AND (b.is_active = true OR s.branch_id IS NOT NULL OR x.branch_id IS NOT NULL)
      ORDER BY "totalSales" DESC, b.name ASC`;

    return rows.map((r) => {
      const orderCount    = Number(r.orderCount);
      const totalSales    = Number(r.totalSales);
      const totalExpenses = Number(r.totalExpenses);
      return {
        branchId:      r.branchId,
        branchName:    r.branchName,
        orderCount,
        totalSales,
        totalExpenses,
        netProfit:     totalSales - totalExpenses,
        averageTicket: orderCount > 0 ? totalSales / orderCount : 0,
      };
    });
  }

  /**
   * Mismos filtros que `getDailySeries` (sin cancelados, sin pedidos sin pago,
   * sin cortesías), con la sucursal como segunda dimensión: así la suma de las
   * filas de un día coincide con la serie consolidada de ese día, y la suma de
   * una sucursal con su fila en `getByBranch`.
   */
  async getDailySeriesByBranch(
    tenantId: string,
    from: string,
    to: string,
  ): Promise<BranchDailySeriesItemDto[]> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);

    type RawRow = { date: string; branchId: string; totalSales: unknown; orderCount: bigint };
    const rows = await this.prisma.$queryRaw<RawRow[]>`
      WITH filtered_orders AS (
        SELECT o.id, o.total, o.branch_id,
          DATE(o.created_at::timestamptz AT TIME ZONE ${BOLIVIA_TZ}) AS day,
          NOT EXISTS (
            SELECT 1 FROM order_payments op
            WHERE op.order_id = o.id AND op.method != ${PaymentMethod.CORTESIA}
          ) AS is_courtesy
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
          AND EXISTS (SELECT 1 FROM order_payments op2 WHERE op2.order_id = o.id)
      )
      SELECT
        day::text AS date,
        branch_id AS "branchId",
        COALESCE(SUM(CASE WHEN NOT is_courtesy THEN total ELSE 0 END), 0) AS "totalSales",
        COUNT(CASE WHEN NOT is_courtesy THEN 1 END)::bigint AS "orderCount"
      FROM filtered_orders
      GROUP BY day, branch_id
      ORDER BY day ASC, branch_id ASC`;

    return rows.map((r) => ({
      date:       r.date,
      branchId:   r.branchId,
      totalSales: Number(r.totalSales),
      orderCount: Number(r.orderCount),
    }));
  }

  async getTopCategories(
    tenantId: string,
    branchId: string | null,
    from: string,
    to: string,
    limit = 20,
  ): Promise<TopCategoryDto[]> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);
    const branchFilter = branchId
      ? Prisma.sql`AND o.branch_id = ${branchId}`
      : Prisma.sql``;

    type RawRow = {
      categoryId:    string | null;
      categoryName:  string | null;
      totalQuantity: bigint;
      totalRevenue:  unknown;
    };
    const rows = await this.prisma.$queryRaw<RawRow[]>`
      SELECT
        c.id   AS "categoryId",
        c.name AS "categoryName",
        SUM(oi.quantity)::bigint AS "totalQuantity",
        SUM(oi.subtotal)         AS "totalRevenue"
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      LEFT JOIN products p ON p.id = oi.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE o.tenant_id = ${tenantId}
        ${branchFilter}
        AND o.created_at BETWEEN ${fromTs} AND ${toTs}
        AND o.status != ${OrderStatus.CANCELLED}
      GROUP BY c.id, c.name
      ORDER BY "totalQuantity" DESC
      LIMIT ${limit}`;

    return rows.map((r) => ({
      categoryId:    r.categoryId   ?? null,
      categoryName:  r.categoryName ?? null,
      totalQuantity: Number(r.totalQuantity),
      totalRevenue:  Number(r.totalRevenue),
    }));
  }

  async getByHour(
    tenantId: string,
    branchId: string | null,
    from: string,
    to: string,
  ): Promise<HourlyDataDto[]> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);
    const branchFilter = branchId
      ? Prisma.sql`AND o.branch_id = ${branchId}`
      : Prisma.sql``;

    type RawRow = { hour: number; totalSales: unknown; orderCount: bigint };
    const rows = await this.prisma.$queryRaw<RawRow[]>`
      WITH filtered_orders AS (
        SELECT o.id, o.total,
          EXTRACT(HOUR FROM o.created_at::timestamptz AT TIME ZONE ${BOLIVIA_TZ})::int AS hour,
          NOT EXISTS (
            SELECT 1 FROM order_payments op
            WHERE op.order_id = o.id AND op.method != ${PaymentMethod.CORTESIA}
          ) AS is_courtesy
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          ${branchFilter}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
          AND EXISTS (SELECT 1 FROM order_payments op2 WHERE op2.order_id = o.id)
      )
      SELECT
        hour,
        COALESCE(SUM(CASE WHEN NOT is_courtesy THEN total ELSE 0 END), 0) AS "totalSales",
        COUNT(CASE WHEN NOT is_courtesy THEN 1 END)::bigint AS "orderCount"
      FROM filtered_orders
      GROUP BY hour
      ORDER BY hour ASC`;

    return rows.map((r) => ({
      hour:       Number(r.hour),
      totalSales: Number(r.totalSales),
      orderCount: Number(r.orderCount),
    }));
  }

  async getByDayHour(
    tenantId: string,
    branchId: string | null,
    from: string,
    to: string,
  ): Promise<DayHourDataDto[]> {
    const fromTs = new Date(from);
    const toTs   = new Date(to);
    const branchFilter = branchId
      ? Prisma.sql`AND o.branch_id = ${branchId}`
      : Prisma.sql``;

    type RawRow = { dayOfWeek: number; hour: number; totalSales: unknown; orderCount: bigint };
    const rows = await this.prisma.$queryRaw<RawRow[]>`
      WITH filtered_orders AS (
        SELECT o.id, o.total,
          EXTRACT(DOW  FROM o.created_at::timestamptz AT TIME ZONE ${BOLIVIA_TZ})::int AS day_of_week,
          EXTRACT(HOUR FROM o.created_at::timestamptz AT TIME ZONE ${BOLIVIA_TZ})::int AS hour,
          NOT EXISTS (
            SELECT 1 FROM order_payments op
            WHERE op.order_id = o.id AND op.method != ${PaymentMethod.CORTESIA}
          ) AS is_courtesy
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          ${branchFilter}
          AND o.created_at BETWEEN ${fromTs} AND ${toTs}
          AND o.status != ${OrderStatus.CANCELLED}
          AND EXISTS (SELECT 1 FROM order_payments op2 WHERE op2.order_id = o.id)
      )
      SELECT
        day_of_week AS "dayOfWeek",
        hour,
        COALESCE(SUM(CASE WHEN NOT is_courtesy THEN total ELSE 0 END), 0) AS "totalSales",
        COUNT(CASE WHEN NOT is_courtesy THEN 1 END)::bigint AS "orderCount"
      FROM filtered_orders
      GROUP BY day_of_week, hour
      ORDER BY day_of_week, hour`;

    return rows.map((r) => ({
      dayOfWeek:  Number(r.dayOfWeek),
      hour:       Number(r.hour),
      totalSales: Number(r.totalSales),
      orderCount: Number(r.orderCount),
    }));
  }

  async resetOrderSequences(tenantId: string, periods: string[]): Promise<void> {
    await this.prisma.branchOrderSequence.deleteMany({
      where: { tenantId, period: { in: periods } },
    });
  }

  private mapReport(row: Record<string, unknown>): DailyReportResult {
    return {
      totalSales:    Number(row.totalSales   ?? 0),
      orderCount:    Number(row.orderCount   ?? 0),
      averageTicket: Number(row.averageTicket ?? 0),
      paymentBreakdown: {
        cash:     Number(row.cashSales     ?? 0),
        qr:       Number(row.qrSales       ?? 0),
        transfer: Number(row.transferSales ?? 0),
        cortesia: Number(row.courtesySales ?? 0),
      },
      ordersByType: {
        dineIn:   Number(row.dineInCount   ?? 0),
        takeout:  Number(row.takeoutCount  ?? 0),
        delivery: Number(row.deliveryCount ?? 0),
      },
    };
  }
}
