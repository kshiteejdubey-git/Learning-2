-- CreateTable lesson_progresses
CREATE TABLE "lesson_progresses" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "lessonId" UUID NOT NULL,
  "watchedSeconds" INTEGER NOT NULL DEFAULT 0,
  "completed" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "lesson_progresses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lesson_progresses_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "institutes"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lesson_progresses_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lesson_progresses_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "lesson_progresses_tenantId_studentId_lessonId_key" ON "lesson_progresses"("tenantId", "studentId", "lessonId");
CREATE INDEX "lesson_progresses_tenantId_studentId_idx" ON "lesson_progresses"("tenantId", "studentId");

ALTER TABLE "lesson_progresses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lesson_progresses" FORCE ROW LEVEL SECURITY;
CREATE POLICY lesson_progresses_tenant_isolation ON "lesson_progresses"
  USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

