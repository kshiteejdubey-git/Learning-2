# Architecture Notes

## Multi-Tenancy Model

- **Database Isolation**: Shared PostgreSQL database with `tenantId` discriminator on all tenant-owned tables (`users`, `audit_logs`, and upcoming LMS domain tables).
- **Request Context**: `RequestContextMiddleware` attaches `x-request-id` and propagates `x-tenant-id` for tenant-scoped logging and guards.
- **White-Label Support**: `TenantBranding` stores per-institute app name, colors, logo, splash screen, and Android package ID.

## API Conventions

- Base prefix: `/api/v1`
- Swagger UI: `/docs`
- Standardized error responses via `AllExceptionsFilter`
- Environment validation via `@lms/config` (`zod`) at startup

