-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
CREATE TYPE "TicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateTable subscription_plans
CREATE TABLE "subscription_plans" (
  "id" UUID NOT NULL,
  "tier" "SubscriptionPlanTier" NOT NULL,
  "name" TEXT NOT NULL,
  "monthlyPricePaise" INTEGER NOT NULL,
  "yearlyPricePaise" INTEGER NOT NULL,
  "maxStudents" INTEGER NOT NULL,
  "maxStorageGb" INTEGER NOT NULL,
  "whiteLabelIncluded" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "subscription_plans_tier_key" ON "subscription_plans"("tier");

-- CreateTable support_tickets
CREATE TABLE "support_tickets" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "subject" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
  "priority" "TicketPriority" NOT NULL DEFAULT 'MEDIUM',
  "createdBy" TEXT NOT NULL,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_tickets_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "institutes"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "support_tickets_tenantId_status_idx" ON "support_tickets"("tenantId", "status");
CREATE INDEX "support_tickets_status_priority_idx" ON "support_tickets"("status", "priority");

-- CreateTable platform_settings
CREATE TABLE "platform_settings" (
  "id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "platformName" TEXT NOT NULL DEFAULT 'LMS SaaS Platform',
  "supportEmail" TEXT NOT NULL DEFAULT 'support@lmsplatform.com',
  "defaultTrialDays" INTEGER NOT NULL DEFAULT 14,
  "maxVideoUploadMb" INTEGER NOT NULL DEFAULT 2048,
  "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
  "allowSelfRegistration" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "platform_settings_key_key" ON "platform_settings"("key");

-- Enable RLS on support_tickets
ALTER TABLE "support_tickets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_tickets" FORCE ROW LEVEL SECURITY;
CREATE POLICY support_tickets_tenant_isolation ON "support_tickets"
  USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

