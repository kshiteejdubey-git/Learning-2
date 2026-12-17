-- CreateEnum
CREATE TYPE "OtpChannel" AS ENUM ('PHONE_SMS', 'EMAIL');
CREATE TYPE "OtpPurpose" AS ENUM ('LOGIN', 'PASSWORD_RESET');
CREATE TYPE "LoginMethod" AS ENUM ('EMAIL_PASSWORD', 'MOBILE_OTP', 'REFRESH_TOKEN');

-- AlterTable users
ALTER TABLE "users"
  ADD COLUMN "isSuspended" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "suspendedReason" TEXT;

-- CreateTable user_sessions
CREATE TABLE "user_sessions" (
  "id" UUID NOT NULL,
  "tenantId" UUID,
  "userId" UUID NOT NULL,
  "tokenFamily" UUID NOT NULL,
  "refreshTokenHash" TEXT NOT NULL,
  "deviceId" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_sessions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "institutes"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "user_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "user_sessions_userId_revokedAt_idx" ON "user_sessions"("userId", "revokedAt");
CREATE INDEX "user_sessions_tokenFamily_idx" ON "user_sessions"("tokenFamily");
CREATE INDEX "user_sessions_tenantId_userId_idx" ON "user_sessions"("tenantId", "userId");

-- CreateTable otp_verifications
CREATE TABLE "otp_verifications" (
  "id" UUID NOT NULL,
  "tenantId" UUID,
  "target" TEXT NOT NULL,
  "channel" "OtpChannel" NOT NULL,
  "purpose" "OtpPurpose" NOT NULL,
  "otpHash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "otp_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "otp_verifications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "institutes"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "otp_verifications_tenantId_target_purpose_consumedAt_idx" ON "otp_verifications"("tenantId", "target", "purpose", "consumedAt");
CREATE INDEX "otp_verifications_expiresAt_idx" ON "otp_verifications"("expiresAt");

-- CreateTable login_histories
CREATE TABLE "login_histories" (
  "id" UUID NOT NULL,
  "tenantId" UUID,
  "userId" UUID,
  "identifier" TEXT NOT NULL,
  "loginMethod" "LoginMethod" NOT NULL,
  "success" BOOLEAN NOT NULL,
  "failureReason" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "deviceId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "login_histories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "login_histories_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "institutes"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "login_histories_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "login_histories_tenantId_userId_createdAt_idx" ON "login_histories"("tenantId", "userId", "createdAt");
CREATE INDEX "login_histories_userId_createdAt_idx" ON "login_histories"("userId", "createdAt");

-- Enable Row Level Security on Auth Tables
ALTER TABLE "user_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_sessions" FORCE ROW LEVEL SECURITY;
CREATE POLICY user_sessions_tenant_isolation ON "user_sessions"
  USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

ALTER TABLE "otp_verifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "otp_verifications" FORCE ROW LEVEL SECURITY;
CREATE POLICY otp_verifications_tenant_isolation ON "otp_verifications"
  USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

ALTER TABLE "login_histories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "login_histories" FORCE ROW LEVEL SECURITY;
CREATE POLICY login_histories_tenant_isolation ON "login_histories"
  USING (is_rls_bypassed() OR "tenantId" = current_tenant_uuid())
  WITH CHECK (is_rls_bypassed() OR "tenantId" = current_tenant_uuid());

