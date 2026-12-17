import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { extractSubdomain } from '@lms/shared';
import { TenantResolverService } from '../../auth/services/tenant-resolver.service';
import { TenantContextStore } from '../tenant-context.store';

export interface TenantAwareRequest extends Request {
  resolvedTenant?: {
    id: string;
    slug: string;
    name: string;
  } | null;
}

@Injectable()
export class TenantResolutionMiddleware implements NestMiddleware {
  constructor(private readonly tenantResolver: TenantResolverService) {}

  async use(req: TenantAwareRequest, _res: Response, next: NextFunction): Promise<void> {
    const host = req.headers.host;
    const rootDomain = process.env.ROOT_DOMAIN ?? 'localhost';
    const slugHeader = req.headers['x-tenant-slug'];
    const subdomain = host ? extractSubdomain(host, rootDomain) : null;

    const instituteSlug =
      typeof slugHeader === 'string' && slugHeader.trim().length > 0
        ? slugHeader.trim().toLowerCase()
        : subdomain ?? undefined;

    let resolvedTenant: { id: string; slug: string; name: string } | null = null;

    try {
      const tenant = await this.tenantResolver.resolveTenant({
        host,
        instituteSlug,
        required: false,
      });
      if (tenant) {
        resolvedTenant = { id: tenant.id, slug: tenant.slug, name: tenant.name };
      }
    } catch {
      // Suspended/invalid tenant errors are handled explicitly in guards/endpoints
      resolvedTenant = null;
    }

    req.resolvedTenant = resolvedTenant;

    TenantContextStore.run(
      {
        tenantId: resolvedTenant?.id ?? null,
        tenantSlug: resolvedTenant?.slug ?? null,
        bypassRls: false,
      },
      () => next(),
    );
  }
}

