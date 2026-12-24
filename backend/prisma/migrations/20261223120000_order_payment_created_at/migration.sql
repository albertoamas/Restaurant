-- Fecha del cobro. La caja sumaba el efectivo por la fecha del pedido: uno pendiente de un turno
-- y cobrado en el siguiente no entraba en ninguno, y el segundo cerraba con un sobrante falso.
ALTER TABLE "order_payments" ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now();

-- Los cobros ya registrados toman la fecha de su pedido: la caja que esté abierta durante el
-- despliegue sigue dando el mismo total que antes.
UPDATE "order_payments" op SET "created_at" = o."created_at" FROM "orders" o WHERE o."id" = op."order_id";
