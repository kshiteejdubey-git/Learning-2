import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { AuthenticatedUser, UserRole } from '@lms/types';
import { PrismaService } from '../../prisma/prisma.service';
import { TenantContextStore } from '../../tenancy/tenant-context.store';
import { IS_PUBLIC_KEY } from '../decorators/auth.decorators';

interface JwtPayload {
  sub: string;
  tenantId: string | null;
  roleSlug: string;
  permissions: string[];
  sessionId: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly accessSecret: string;

  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.accessSecret =
      this.configService.get<string>('JWT_ACCESS_SECRET') ??
      'dev_only_fallback_secret_change_in_prod_32chars';
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<
      Request & { user?: AuthenticatedUser; resolvedTenantId?: string | null }
    >();

    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Missing bearer token');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.accessSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    // Verify session is active and user is not suspended in DB
    const session = await this.prisma.userSession.findUnique({
      where: { id: payload.sessionId },
      select: {
        id: true,
        revokedAt: true,
        expiresAt: true,
        user: {
          select: {
            id: true,
            tenantId: true,
            isActive: true,
            isSuspended: true,
            deletedAt: true,
            role: {
              select: {
                slug: true,
                permissions: {
                  select: { permission: { select: { code: true } } },
                },
              },
            },
          },
        },
      },
    });

    if (!session || session.revokedAt !== null || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session has been revoked or expired');
    }

    if (!session.user || session.user.deletedAt || !session.user.isActive) {
      throw new ForbiddenException('Account is inactive');
    }

    if (session.user.isSuspended) {
      throw new ForbiddenException('Account is suspended');
    }

    // Always resolve tenantId and permissions from DB user record, never trust client claims
    const authenticatedUser: AuthenticatedUser = {
      userId: session.user.id,
      tenantId: session.user.tenantId,
      roleSlug: session.user.role.slug.toUpperCase(),
      permissions: session.user.role.permissions.map((rp) => rp.permission.code),
      sessionId: session.id,
    };

    request.user = authenticatedUser;
    request.resolvedTenantId = session.user.tenantId;

    TenantContextStore.setTenantId(
      session.user.tenantId,
      authenticatedUser.roleSlug === UserRole.SUPER_ADMIN,
    );

    return true;
  }
}

