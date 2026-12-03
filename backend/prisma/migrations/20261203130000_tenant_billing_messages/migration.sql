-- Historial de mensajes de cobro de /admin. Solo EXPAND: tabla nueva.
CREATE TABLE "tenant_billing_messages" (
  "id"           TEXT NOT NULL,
  "tenant_id"    TEXT NOT NULL,
  "type"         VARCHAR(30) NOT NULL,
  "period_year"  INTEGER,
  "period_month" INTEGER,
  "sent_at"      TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "tenant_billing_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "tenant_billing_messages_tenant_id_sent_at_idx"
  ON "tenant_billing_messages"("tenant_id", "sent_at");

ALTER TABLE "tenant_billing_messages"
  ADD CONSTRAINT "tenant_billing_messages_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
