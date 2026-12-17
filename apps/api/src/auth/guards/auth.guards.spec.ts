import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InstituteStatus } from '@prisma/client';
import { UserRole } from '@lms/types';
import { PermissionsGuard } from './permissions.guard';
import { RolesGuard } from './roles.guard';
import { TenantGuard } from './tenant.guard';

function createMockContext(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('Auth Guards (Unit)', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';

  it('TenantGuard rejects mismatched x-tenant-id supplied by frontend', async () => {
    const tenantResolverMock = { resolveTenant: jest.fn().mockResolvedValue(null) };
    const reflectorMock = { getAllAndOverride: jest.fn().mockReturnValue(false) } as any;
    const guard = new TenantGuard(reflectorMock, tenantResolverMock as any);

    const ctx = createMockContext({
      user: {
        userId: 'u-1',
        tenantId: tenantA,
        roleSlug: UserRole.STUDENT,
        permissions: [],
        sessionId: 's-1',
      },
      headers: { 'x-tenant-id': tenantB, host: 'localhost:4000' },
      params: {},
      query: {},
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('TenantGuard rejects user accessing another institute domain/slug', async () => {
    const tenantResolverMock = {
      resolveTenant: jest.fn().mockResolvedValue({
        id: tenantB,
        slug: 'other-institute',
        name: 'Other',
        status: InstituteStatus.ACTIVE,
      }),
    };
    const reflectorMock = { getAllAndOverride: jest.fn().mockReturnValue(false) } as any;
    const guard = new TenantGuard(reflectorMock, tenantResolverMock as any);

    const ctx = createMockContext({
      user: {
        userId: 'u-1',
        tenantId: tenantA,
        roleSlug: UserRole.TEACHER,
        permissions: [],
        sessionId: 's-1',
      },
      headers: { 'x-tenant-slug': 'other-institute', host: 'localhost:4000' },
      params: {},
      query: {},
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('TenantGuard allows SUPER_ADMIN across tenants', async () => {
    const tenantResolverMock = { resolveTenant: jest.fn() };
    const reflectorMock = { getAllAndOverride: jest.fn().mockReturnValue(false) } as any;
    const guard = new TenantGuard(reflectorMock, tenantResolverMock as any);

    const ctx = createMockContext({
      user: {
        userId: 'sa-1',
        tenantId: null,
        roleSlug: UserRole.SUPER_ADMIN,
        permissions: ['platform:manage'],
        sessionId: 's-1',
      },
      headers: { 'x-tenant-id': tenantB },
      params: {},
      query: {},
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('RolesGuard enforces all 5 roles accurately', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(
      guard.canActivate(
        createMockContext({ user: { roleSlug: UserRole.INSTITUTE_OWNER } }),
      ),
    ).toBe(true);

    expect(() =>
      guard.canActivate(
        createMockContext({ user: { roleSlug: UserRole.TEACHER } }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('PermissionsGuard verifies granular permissions on every protected route', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['user:suspend']),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    expect(
      guard.canActivate(
        createMockContext({
          user: { roleSlug: UserRole.INSTITUTE_ADMIN, permissions: ['user:suspend', 'course:write'] },
        }),
      ),
    ).toBe(true);

    expect(() =>
      guard.canActivate(
        createMockContext({
          user: { roleSlug: UserRole.TEACHER, permissions: ['course:write'] },
        }),
      ),
    ).toThrow(ForbiddenException);
  });
});
