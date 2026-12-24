-- Quién anuló, cuándo y por qué. Nullable: lo anulado antes no tiene el dato.
-- El nombre se guarda como estaba al anular, igual que el nombre del producto en order_items.
ALTER TABLE "orders" ADD COLUMN "cancelled_by" TEXT;
ALTER TABLE "orders" ADD COLUMN "cancelled_by_name" TEXT;
ALTER TABLE "orders" ADD COLUMN "cancelled_at" TIMESTAMPTZ(3);
ALTER TABLE "orders" ADD COLUMN "cancel_reason" TEXT;

-- Clave del intento de venta (cabecera Idempotency-Key): reenviar la misma venta no la duplica.
ALTER TABLE "orders" ADD COLUMN "request_key" TEXT;
CREATE UNIQUE INDEX "orders_tenant_id_request_key_key" ON "orders"("tenant_id", "request_key");
