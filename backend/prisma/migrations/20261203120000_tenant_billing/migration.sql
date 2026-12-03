-- Cobros de la mensualidad en /admin. Solo EXPAND: dos tablas nuevas, ninguna existente cambia.
CREATE TABLE "tenant_billing" (
  "tenant_id"         TEXT NOT NULL,
  "contact_name"      VARCHAR(100),
  "whatsapp"          VARCHAR(20),
  "monthly_amount_bs" DECIMAL(10,2),
  "due_day"           INTEGER NOT NULL DEFAULT 29,
  "start_year"        INTEGER NOT NULL,
  "start_month"       INTEGER NOT NULL,
  "created_at"        TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"        TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "tenant_billing_pkey" PRIMARY KEY ("tenant_id")
);

CREATE TABLE "tenant_payments" (
  "id"           TEXT NOT NULL,
  "tenant_id"    TEXT NOT NULL,
  "period_year"  INTEGER NOT NULL,
  "period_month" INTEGER NOT NULL,
  "amount_bs"    DECIMAL(10,2) NOT NULL,
  "note"         VARCHAR(255),
  "paid_at"      TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "tenant_payments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tenant_payments_tenant_id_period_year_period_month_key"
  ON "tenant_payments"("tenant_id", "period_year", "period_month");

ALTER TABLE "tenant_billing"
  ADD CONSTRAINT "tenant_billing_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "tenant_payments"
  ADD CONSTRAINT "tenant_payments_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
