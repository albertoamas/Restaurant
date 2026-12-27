-- Mensualidades cobradas a negocios ya eliminados: solo nombre, mes, monto y fecha. Sin tenant_id a propósito.
CREATE TABLE "deleted_tenant_payments" (
    "id" TEXT NOT NULL,
    "tenant_name" TEXT NOT NULL,
    "period_year" INTEGER NOT NULL,
    "period_month" INTEGER NOT NULL,
    "amount_bs" DECIMAL(10,2) NOT NULL,
    "paid_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "deleted_tenant_payments_pkey" PRIMARY KEY ("id")
);

-- Al borrar un pedido o un cliente, Postgres busca sus filas en estas tablas por esa columna sola:
-- sin índice recorría la tabla entera por cada uno.
CREATE INDEX "orders_customer_id_idx" ON "orders"("customer_id");
CREATE INDEX "raffle_tickets_order_id_idx" ON "raffle_tickets"("order_id");
CREATE INDEX "raffle_tickets_customer_id_idx" ON "raffle_tickets"("customer_id");
CREATE INDEX "raffle_order_spending_order_id_idx" ON "raffle_order_spending"("order_id");
CREATE INDEX "raffle_order_spending_customer_id_idx" ON "raffle_order_spending"("customer_id");
