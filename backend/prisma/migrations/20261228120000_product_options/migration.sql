-- Listas de opciones ("Sabores"), sus opciones y cuántas se eligen en cada producto. Solo agrega:
-- la versión anterior sigue guardando pedidos porque `options` tiene valor por defecto.
CREATE TABLE "option_groups" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "option_groups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "option_items" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "extra_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "option_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "product_option_groups" (
    "product_id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "choose" INTEGER,

    CONSTRAINT "product_option_groups_pkey" PRIMARY KEY ("product_id","group_id")
);

ALTER TABLE "order_items" ADD COLUMN "options" TEXT[] DEFAULT ARRAY[]::TEXT[];

CREATE INDEX "option_groups_tenant_id_created_at_idx" ON "option_groups"("tenant_id", "created_at");
CREATE INDEX "option_items_tenant_id_idx" ON "option_items"("tenant_id");
CREATE INDEX "option_items_group_id_sort_order_idx" ON "option_items"("group_id", "sort_order");
CREATE INDEX "product_option_groups_tenant_id_idx" ON "product_option_groups"("tenant_id");
CREATE INDEX "product_option_groups_group_id_idx" ON "product_option_groups"("group_id");

ALTER TABLE "option_groups" ADD CONSTRAINT "option_groups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "option_items" ADD CONSTRAINT "option_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "option_items" ADD CONSTRAINT "option_items_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "option_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_option_groups" ADD CONSTRAINT "product_option_groups_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_option_groups" ADD CONSTRAINT "product_option_groups_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "option_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_option_groups" ADD CONSTRAINT "product_option_groups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
