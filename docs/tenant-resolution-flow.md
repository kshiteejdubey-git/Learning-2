# Multi-Tenant Resolution & Isolation Flow

This platform supports **hundreds of coaching institutes** on a single reusable codebase across both **SaaS** and **White-Label** models.

## 1. Two Delivery Models

| Aspect | SaaS Model | White-Label Model |
| :--- | :--- | :--- |
| **Web Entry** | `app.lmsplatform.com` or `<slug>.lmsplatform.com` | Custom domain (e.g., `classes.naushadchemistry.com`) |
| **Mobile App** | Single shared Android app (student picks institute via `/tenancy/public/institutes`) | Dedicated Android build via `apps/mobile/tenants/<slug>.json` & `app.config.ts` |
| **Branding** | Platform default or institute accent | Custom `appName`, `primaryColor`, `secondaryColor`, `logoUrl`, `faviconUrl`, `splashScreenUrl`, `androidPackageId` |
| **Data & Infra** | Shared NestJS + PostgreSQL + Redis + S3 | Same shared infra, strictly isolated by `tenantId` + PostgreSQL RLS |

## 2. End-to-End Tenant Resolution Flow

```mermaid
sequenceDiagram
    participant Client as Web / Mobile Client
    participant Edge as Next.js Middleware
    participant MW as NestJS TenantResolutionMiddleware
    participant Guards as JwtAuthGuard + TenantGuard
    participant Service as TenancyService
    participant DB as PostgreSQL (RLS)

    Client->>Edge: Request (Host / Subdomain / x-tenant-slug)
    Edge->>Edge: Extract subdomain or custom domain -> set x-tenant-slug / x-custom-domain
    Edge->>MW: Forward API request
    MW->>MW: Resolve Institute from Domain or slug (never raw tenantId)
    MW->>MW: Store { tenantId, bypassRls: false } in AsyncLocalStorage
    MW->>Guards: Enter controller guard pipeline
    Guards->>Guards: Verify JWT + Session -> Lock user.tenantId from DB
    Guards->>Guards: Reject 403 if client x-tenant-id / Host / slug != user.tenantId
    Guards->>Service: Execute business logic
    Service->>DB: prisma.withTenantContext(user.tenantId, tx => ...)
    DB->>DB: SET LOCAL app.current_tenant_id = user.tenantId
    DB-->>Service: Return ONLY rows matching tenantId (enforced by RLS)
```

## 3. Defense-in-Depth Isolation Layers

1. **Middleware Layer (`TenantResolutionMiddleware`)**: Resolves tenant from `Host` (via `domains` table) or `x-tenant-slug` / subdomain and initializes `TenantContextStore` (`AsyncLocalStorage`).
2. **Authentication Layer (`JwtAuthGuard`)**: Always loads `tenantId` from the authenticated user's DB record (`UserSession` -> `User`), ignoring any client-supplied `tenantId`.
3. **Authorization Layer (`TenantGuard`)**: Explicitly rejects (`403 Forbidden`) if a client attempts to pass a mismatched `x-tenant-id`, `params.tenantId`, `query.tenantId`, `x-tenant-slug`, or custom `Host`.
4. **Database Layer (`PrismaService.withTenantContext` + PostgreSQL RLS)**: Sets `app.current_tenant_id` inside a transaction so PostgreSQL's `FORCE ROW LEVEL SECURITY` policies block cross-tenant reads/writes even if an application query omits a `where: { tenantId }` filter.

