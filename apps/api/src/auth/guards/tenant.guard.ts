import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AuthenticatedUser, UserRole } from '@lms/types';
import { IS_PUBLIC_KEY } from '../decorators/auth.decorators';
import { TenantResolverService } from '../services/tenant-resolver.service';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tenantResolver: TenantResolverService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }
    const request = context.switchToHttp().getRequest<
      Request & { user?: AuthenticatedUser }
    >();

    const user = request.user;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    const isSuperAdmin = user.roleSlug.toUpperCase() === UserRole.SUPER_ADMIN;
    if (isSuperAdmin) {
      return true;
    }

    if (!user.tenantId) {
      throw new ForbiddenException('User is not associated with any institute');
    }

    // Never trust a raw tenantId supplied by the frontend in headers, query, or params
    const clientTenantParam =
      (request.params?.tenantId as string | undefined) ??
      (request.query?.tenantId as string | undefined) ??
      (request.headers['x-tenant-id'] as string | undefined);

    if (clientTenantParam && clientTenantParam !== user.tenantId) {
      throw new ForbiddenException('Cross-tenant access is prohibited');
    }

    // If a custom domain or x-tenant-slug header is present, verify membership on the backend
    const tenantSlugHeader = request.headers['x-tenant-slug'] as string | undefined;
    const host = request.headers.host;

    const resolved = await this.tenantResolver.resolveTenant({
      host,
      instituteSlug: tenantSlugHeader,
      required: Boolean(tenantSlugHeader),
    });

    if (resolved && resolved.id !== user.tenantId) {
      throw new ForbiddenException('User does not belong to this institute');
    }

    return true;
  }
}
