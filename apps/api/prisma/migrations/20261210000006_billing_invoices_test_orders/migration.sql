-- AlterTable orders to support Test Series purchases as well as Courses
ALTER TABLE "orders"
  ALTER COLUMN "courseId" DROP NOT NULL,
  ADD COLUMN "testId" UUID;

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_testId_fkey" FOREIGN KEY ("testId") REFERENCES "tests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable subscription_invoices (Platform SaaS Billing)
CREATE TABLE "subscription_invoices" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "subscriptionId" UUID NOT NULL,
  "invoiceNumber" TEXT NOT NULL,
  "amountPaise" INTEGER NOT NULL,
  "taxPaise" INTEGER NOT NULL DEFAULT 0,
  "totalPaise" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PAID',
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "subscription_invoices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subscription_invoices_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "institutes"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "subscription_invoices_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "subscription_invoices_invoiceNumber_key" ON "subscription_invoices"("invoiceNumber");
CREATE INDEX "subscription_invoices_tenantId_issuedAt_idx" ON "subscription_invoices"("tenantId", "issuedAt");

ALTER TABLE "subscription_invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription_invoices" FORCE ROW LEVEL SECURITY;
CREATE POLICY subscription_invoices_tenant_isolation ON "subscription_invoices"
  USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

