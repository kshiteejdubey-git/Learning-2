-- ============================================================================
-- PostgreSQL Row Level Security (RLS) for Strict Multi-Tenant Isolation
-- ============================================================================

CREATE OR REPLACE FUNCTION current_tenant_uuid() RETURNS uuid AS $$
BEGIN
  RETURN NULLIF(current_setting('app.current_tenant_id', true), '')::uuid;
EXCEPTION
  WHEN invalid_text_representation THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION is_rls_bypassed() RETURNS boolean AS $$
BEGIN
  RETURN COALESCE(current_setting('app.bypass_rls', true), 'false') = 'true';
END;
$$ LANGUAGE plpgsql STABLE;

-- Enable RLS on all strict tenant-owned tables
DO $$
DECLARE
  tbl text;
  strict_tables text[] := ARRAY[
    'institute_settings',
    'white_label_settings',
    'domains',
    'subscriptions',
    'students',
    'teachers',
    'categories',
    'courses',
    'subjects',
    'chapters',
    'lessons',
    'videos',
    'enrollments',
    'coupons',
    'orders',
    'payments',
    'live_classes',
    'tests',
    'questions',
    'question_options',
    'test_questions',
    'test_attempts',
    'results',
    'study_materials',
    'notifications'
  ];
BEGIN
  FOREACH tbl IN ARRAY strict_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid()) WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());',
      tbl
    );
  END LOOP;
END $$;

-- Nullable tenantId tables (System Roles, Super Admin Users, Platform Audit Logs)
ALTER TABLE "roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "roles" FORCE ROW LEVEL SECURITY;
CREATE POLICY roles_tenant_isolation ON "roles"
  USING (is_rls_bypassed() OR "tenantId" IS NULL OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" FORCE ROW LEVEL SECURITY;
CREATE POLICY users_tenant_isolation ON "users"
  USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_logs_tenant_isolation ON "audit_logs"
  USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

