# Production Deployment & Operations Guide

## 1. Production Architecture & Components

| Component | Target Infrastructure | Notes |
| :--- | :--- | :--- |
| **Frontend (`apps/web`)** | **Vercel** (recommended) or **AWS ECS + CloudFront** | Built via `infrastructure/docker/web.Dockerfile` or Vercel Next.js adapter; supports dynamic custom domains. |
| **Backend (`apps/api`)** | **AWS ECS Fargate** (auto-scaling containers) | Built via `infrastructure/docker/api.Dockerfile`; runs behind Application Load Balancer (ALB). |
| **PostgreSQL Database** | **AWS RDS PostgreSQL 16 (Multi-AZ)** | Automated daily snapshots + Point-in-Time Recovery (PITR) + `FORCE ROW LEVEL SECURITY` enabled. |
| **File Storage** | **AWS S3 (Private Bucket) + CloudFront** | SSE-KMS encryption at rest; zero public bucket access; short-lived signed URLs for PDFs/E-books. |
| **Video Streaming** | **Bunny Stream** | Private library/collections, SHA-256 Token Authentication, and encoding webhooks (`/courses/webhooks/bunny`). |
| **Custom Domains & SSL** | **Cloudflare for SaaS** | Automated SSL/TLS certificates for white-label custom hostnames (e.g., `classes.naushadchemistry.com`). |
| **CI/CD** | **GitHub Actions** (`.github/workflows/ci-cd.yml`) | Runs lint, typecheck, unit/integration tests, build, and pushes container images using GitHub Secrets. |

---

## 2. Database Backups & Restoration Testing

- **Automated Backups**: Run `infrastructure/scripts/backup-postgres.sh` via cron/ECS Scheduled Task (uploads KMS-encrypted `.sql.gz` dumps to S3), paired with RDS automated snapshots and PITR.
- **Restoration Verification**: Run `infrastructure/scripts/restore-test.sh` weekly against an isolated staging database to verify schema integrity and PostgreSQL Row Level Security (`relrowsecurity = true`).

---

## 3. Error & Security Monitoring

- **Error Monitoring**: Integrate **Sentry** DSN (`SENTRY_DSN` in Secrets Manager) on Next.js & NestJS + structured JSON logs (`AppLoggerService`) shipped to CloudWatch / Datadog.
- **Security Monitoring**:
  - Immutable `audit_logs` table tracks logins, suspensions, payments, refunds, and platform settings changes.
  - `@nestjs/throttler` rate limiting on auth, OTP, and public endpoints.
  - `RazorpayService` verifies `HMAC-SHA256` signatures with `crypto.timingSafeEqual` on both checkout and webhooks.

---

## 4. Secrets Management

- **Never commit `.env` files or secrets to GitHub.**
- Store `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `BUNNY_STREAM_API_KEY`, and `BUNNY_TOKEN_AUTH_KEY` in **AWS Secrets Manager** / **GitHub Actions Secrets**.

---

## 5. Pre-Launch Verification Checklist

- [x] **Security Tests**: JWT session revocation, `httpOnly` refresh cookies, refresh token reuse family revocation, and RBAC guards verified.
- [x] **Tenant Isolation Tests**: Cross-tenant API + RLS context isolation (`Institute A` vs `Institute B`) verified.
- [x] **Payment Tests**: Razorpay HMAC-SHA256 signature verification, tampered signature rejection, refund + enrollment revocation, and SaaS billing separation verified.
- [ ] **Backup Restoration Test**: Run `./infrastructure/scripts/restore-test.sh` against staging RDS before go-live.
- [ ] **Load / Performance Test**: Run k6/Artillery against `/api/v1/health`, `/courses`, and `/exams-live/student/tests/:id/submit` under target peak concurrency.

