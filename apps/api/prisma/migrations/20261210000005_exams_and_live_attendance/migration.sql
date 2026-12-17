-- AlterTable tests
ALTER TABLE "tests"
  ADD COLUMN "randomizeQuestions" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable live_attendances
CREATE TABLE "live_attendances" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "liveClassId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leftAt" TIMESTAMP(3),
  "durationMin" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "live_attendances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "live_attendances_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "institutes"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "live_attendances_liveClassId_fkey" FOREIGN KEY ("liveClassId") REFERENCES "live_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "live_attendances_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "live_attendances_tenantId_liveClassId_studentId_key" ON "live_attendances"("tenantId", "liveClassId", "studentId");
CREATE INDEX "live_attendances_tenantId_liveClassId_idx" ON "live_attendances"("tenantId", "liveClassId");

ALTER TABLE "live_attendances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "live_attendances" FORCE ROW LEVEL SECURITY;
CREATE POLICY live_attendances_tenant_isolation ON "live_attendances"
  USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

