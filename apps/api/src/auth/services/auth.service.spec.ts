import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InstituteStatus } from '@prisma/client';
import { UserRole } from '@lms/types';
import { AppLoggerService } from '../../common/logger/app-logger.service';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword, hashToken, verifyPassword } from '../utils/password.util';
import { AuthService } from './auth.service';
import { TenantResolverService } from './tenant-resolver.service';

describe('AuthService (Unit)', () => {
  let authService: AuthService;
  let prismaMock: any;
  let tenantResolverMock: any;
  let jwtService: JwtService;

  const tenantId = '11111111-1111-1111-1111-111111111111';
  const userId = '22222222-2222-2222-2222-222222222222';
  const passwordPlain = 'Chemistry@2026';

  beforeEach(() => {
    jwtService = new JwtService({});
    prismaMock = {
      user: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      userSession: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      otpVerification: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      loginHistory: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
      auditLog: {
        create: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    tenantResolverMock = {
      resolveTenant: jest.fn().mockResolvedValue({
        id: tenantId,
        slug: 'naushad-chemistry',
        name: 'Naushad Chemistry Classes',
        status: InstituteStatus.ACTIVE,
      }),
    };

    const configMock = {
      get: jest.fn((key: string, fallback?: string) => {
        if (key === 'JWT_ACCESS_SECRET') return 'test_access_secret_32_characters_long';
        if (key === 'JWT_ACCESS_EXPIRES_IN') return '15m';
        return fallback;
      }),
    } as unknown as ConfigService;

    const loggerMock = {
      debug: jest.fn(),
      warn: jest.fn(),
      log: jest.fn(),
      error: jest.fn(),
    } as unknown as AppLoggerService;

    authService = new AuthService(
      prismaMock as PrismaService,
      jwtService,
      configMock,
      tenantResolverMock as TenantResolverService,
      loggerMock,
    );
  });

  it('hashes and verifies passwords securely with scrypt', () => {
    const hashed = hashPassword(passwordPlain);
    expect(hashed).toContain(':');
    expect(verifyPassword(passwordPlain, hashed)).toBe(true);
    expect(verifyPassword('WrongPassword', hashed)).toBe(false);
  });

  it('authenticates user with valid email/password and records login history', async () => {
    prismaMock.user.findFirst.mockResolvedValue({
      id: userId,
      tenantId,
      email: 'student@naushadchemistry.local',
      phone: '+919876500002',
      fullName: 'Aarav',
      passwordHash: hashPassword(passwordPlain),
      isActive: true,
      isSuspended: false,
      suspendedReason: null,
      institute: { status: InstituteStatus.ACTIVE },
      role: {
        slug: 'student',
        permissions: [{ permission: { code: 'course:read' } }],
      },
    });

    const result = await authService.loginWithEmail(
      {
        email: 'student@naushadchemistry.local',
        password: passwordPlain,
        instituteSlug: 'naushad-chemistry',
      },
      { ipAddress: '127.0.0.1' },
    );

    expect(result.accessToken).toBeDefined();
    expect(result.refreshToken).toBeDefined();
    expect(result.user.tenantId).toBe(tenantId);
    expect(result.user.role).toBe('STUDENT');
    expect(prismaMock.loginHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ success: true, tenantId, userId }),
      }),
    );
  });

  it('rejects suspended user accounts on login', async () => {
    prismaMock.user.findFirst.mockResolvedValue({
      id: userId,
      tenantId,
      email: 'student@naushadchemistry.local',
      passwordHash: hashPassword(passwordPlain),
      isActive: true,
      isSuspended: true,
      suspendedReason: 'Policy violation',
      institute: { status: InstituteStatus.ACTIVE },
      role: { slug: 'student', permissions: [] },
    });

    await expect(
      authService.loginWithEmail(
        {
          email: 'student@naushadchemistry.local',
          password: passwordPlain,
          instituteSlug: 'naushad-chemistry',
        },
        {},
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('detects refresh token reuse and revokes the entire token family', async () => {
    const rawToken = 'a'.repeat(48);
    const familyId = '33333333-3333-3333-3333-333333333333';

    prismaMock.userSession.findFirst.mockResolvedValue({
      id: '44444444-4444-4444-4444-444444444444',
      userId,
      tokenFamily: familyId,
      refreshTokenHash: hashToken(rawToken),
      revokedAt: new Date(), // Already rotated!
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: userId,
        tenantId,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        role: { slug: 'student', permissions: [] },
      },
    });

    await expect(authService.refreshTokens(rawToken, {})).rejects.toThrow(UnauthorizedException);
    expect(prismaMock.userSession.updateMany).toHaveBeenCalledWith({
      where: { tokenFamily: familyId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('prevents non-Super-Admin from suspending a user in another institute', async () => {
    const otherTenantId = '99999999-9999-9999-9999-999999999999';
    prismaMock.user.findFirst.mockResolvedValue({
      id: '55555555-5555-5555-5555-555555555555',
      tenantId: otherTenantId,
      role: { slug: 'student' },
    });

    await expect(
      authService.setAccountSuspension(
        {
          userId,
          tenantId,
          roleSlug: UserRole.INSTITUTE_ADMIN,
          permissions: ['user:suspend'],
          sessionId: 'sess-1',
        },
        '55555555-5555-5555-5555-555555555555',
        { suspended: true, reason: 'Test' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});

