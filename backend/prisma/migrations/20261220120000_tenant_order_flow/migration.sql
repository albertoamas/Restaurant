-- Cómo salen los pedidos del negocio: KITCHEN (con preparación, el de siempre) o COUNTER (al momento).
-- Con default: los negocios existentes quedan en KITCHEN y no notan el cambio.
ALTER TABLE "tenants" ADD COLUMN "order_flow" TEXT NOT NULL DEFAULT 'KITCHEN';
