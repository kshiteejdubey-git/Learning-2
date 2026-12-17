import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { InstituteStatus } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { hashPassword } from '../src/auth/utils/password.util';
import { LoggerModule } from '../src/common/logger/logger.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Auth Integration (HTTP + Guards + Cookies + Rotation)', () => {
  let app: INestApplication;

  const tenantAId = '11111111-1111-1111-1111-111111111111';
  const tenantBId = '22222222-2222-2222-2222-222222222222';
  const ownerId = '33333333-3333-3333-3333-333333333333';
  const studentAId = '44444444-4444-4444-4444-444444444444';
  const studentBId = '55555555-5555-5555-5555-555555555555';
  const pass = 'Chemistry@2026';

  let users: any[];
  let sessions: any[];
  let otps: any[];
  let loginHistories: any[];
  let auditLogs: any[];

  beforeEach(async () => {
    const passHash = hashPassword(pass);
    users = [
      {
        id: ownerId,
        tenantId: tenantAId,
        email: 'owner@naushad.local',
        phone: '+919800000001',
        fullName: 'Naushad Owner',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: {
          slug: 'institute_owner',
          permissions: [
            { permission: { code: 'user:suspend' } },
            { permission: { code: 'user:read' } },
          ],
        },
      },
      {
        id: studentAId,
        tenantId: tenantAId,
        email: 'studenta@naushad.local',
        phone: '+919800000002',
        fullName: 'Student A',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: {
          slug: 'student',
          permissions: [{ permission: { code: 'course:read' } }],
        },
      },
      {
        id: studentBId,
        tenantId: tenantBId,
        email: 'studentb@other.local',
        phone: '+919800000003',
        fullName: 'Student B',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: {
          slug: 'student',
          permissions: [{ permission: { code: 'course:read' } }],
        },
      },
    ];
    sessions = [];
    otps = [];
    loginHistories = [];
    auditLogs = [];

    const prismaInMemory: any = {
      institute: {
        findFirst: jest.fn(async ({ where }: any) => {
          if (where.slug === 'naushad-chemistry') {
            return { id: tenantAId, slug: 'naushad-chemistry', name: 'Naushad Chemistry Classes', status: InstituteStatus.ACTIVE };
          }
          if (where.slug === 'other-institute') {
            return { id: tenantBId, slug: 'other-institute', name: 'Other Institute', status: InstituteStatus.ACTIVE };
          }
          return null;
        }),
      },
      domain: { findUnique: jest.fn(async () => null) },
      user: {
        findFirst: jest.fn(async ({ where }: any) => {
          return (
            users.find(
              (u) =>
                (where.id === undefined || u.id === where.id) &&
                (where.tenantId === undefined || u.tenantId === where.tenantId) &&
                (where.email === undefined || u.email === where.email) &&
                (where.phone === undefined || u.phone === where.phone) &&
                u.deletedAt === null,
            ) ?? null
          );
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const user = users.find((u) => u.id === where.id);
          if (user) Object.assign(user, data);
          return user;
        }),
      },
      userSession: {
        create: jest.fn(async ({ data }: any) => {
          const s = { ...data, revokedAt: null, createdAt: new Date() };
          sessions.push(s);
          return s;
        }),
        findUnique: jest.fn(async ({ where }: any) => {
          const s = sessions.find((item) => item.id === where.id);
          if (!s) return null;
          const user = users.find((u) => u.id === s.userId);
          return { ...s, user };
        }),
        findFirst: jest.fn(async ({ where }: any) => {
          const s = sessions.find((item) => item.refreshTokenHash === where.refreshTokenHash);
          if (!s) return null;
          const user = users.find((u) => u.id === s.userId);
          return { ...s, user };
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const s = sessions.find((item) => item.id === where.id);
          if (s) Object.assign(s, data);
          return s;
        }),
        updateMany: jest.fn(async ({ where, data }: any) => {
          let count = 0;
          for (const s of sessions) {
            const matchId = where.id === undefined || s.id === where.id;
            const matchUser = where.userId === undefined || s.userId === where.userId;
            const matchFamily = where.tokenFamily === undefined || s.tokenFamily === where.tokenFamily;
            const matchRevoked = where.revokedAt === undefined || s.revokedAt === where.revokedAt;
            if (matchId && matchUser && matchFamily && matchRevoked) {
              Object.assign(s, data);
              count++;
            }
          }
          return { count };
        }),
      },
      otpVerification: {
        create: jest.fn(async ({ data }: any) => {
          const o = { id: `otp-${otps.length + 1}`, ...data, attempts: 0, maxAttempts: 5, consumedAt: null, createdAt: new Date() };
          otps.push(o);
          return o;
        }),
        findFirst: jest.fn(async ({ where }: any) => {
          return (
            [...otps]
              .reverse()
              .find(
                (o) =>
                  o.tenantId === where.tenantId &&
                  o.target === where.target &&
                  o.purpose === where.purpose &&
                  o.consumedAt === null,
              ) ?? null
          );
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const o = otps.find((item) => item.id === where.id);
          if (o) {
            if (data.attempts?.increment) o.attempts += data.attempts.increment;
            if (data.consumedAt) o.consumedAt = data.consumedAt;
          }
          return o;
        }),
      },
      loginHistory: {
        create: jest.fn(async ({ data }: any) => {
          const entry = { id: `lh-${loginHistories.length + 1}`, ...data, createdAt: new Date() };
          loginHistories.push(entry);
          return entry;
        }),
        findMany: jest.fn(async ({ where }: any) => {
          return loginHistories.filter(
            (l) =>
              (where.tenantId === undefined || l.tenantId === where.tenantId) &&
              (where.userId === undefined || l.userId === where.userId),
          );
        }),
      },
      auditLog: {
        create: jest.fn(async ({ data }: any) => {
          auditLogs.push(data);
          return data;
        }),
      },
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaInMemory)),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
        LoggerModule,
        PrismaModule,
        AuthModule,
      ],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaInMemory)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('logs in via email, sets httpOnly refresh cookie, rotates token, and blocks replay', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({
        email: 'studenta@naushad.local',
        password: pass,
        instituteSlug: 'naushad-chemistry',
      })
      .expect(200);

    expect(loginRes.body.accessToken).toBeDefined();
    expect(loginRes.body.user.tenantId).toBe(tenantAId);
    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('lms_refresh_token=') && c.includes('HttpOnly'))).toBe(true);

    // Refresh rotation using old token
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: loginRes.body.refreshToken })
      .expect(200);

    expect(refreshRes.body.refreshToken).not.toBe(loginRes.body.refreshToken);

    // Replaying the rotated token must fail (401) and revoke the entire family
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: loginRes.body.refreshToken })
      .expect(401);

    // Even the newly issued token in that family is now revoked
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshRes.body.refreshToken })
      .expect(401);
  });

  it('blocks cross-tenant access and enforces RBAC on user suspension', async () => {
    const ownerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({
        email: 'owner@naushad.local',
        password: pass,
        instituteSlug: 'naushad-chemistry',
      })
      .expect(200);

    const ownerToken = ownerLogin.body.accessToken;

    // Owner cannot spoof x-tenant-id to access Tenant B
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-tenant-id', tenantBId)
      .expect(403);

    // Owner cannot suspend Student B from Tenant B
    await request(app.getHttpServer())
      .patch(`/api/v1/auth/users/${studentBId}/suspension`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ suspended: true, reason: 'Cross-tenant attempt' })
      .expect(403);

    // Owner CAN suspend Student A in their own Tenant A
    await request(app.getHttpServer())
      .patch(`/api/v1/auth/users/${studentAId}/suspension`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ suspended: true, reason: 'Fee overdue' })
      .expect(200);

    // Suspended Student A can no longer log in
    await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({
        email: 'studenta@naushad.local',
        password: pass,
        instituteSlug: 'naushad-chemistry',
      })
      .expect(403);
  });

  it('logs out from all devices and immediately invalidates active access tokens', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({
        email: 'studenta@naushad.local',
        password: pass,
        instituteSlug: 'naushad-chemistry',
      })
      .expect(200);

    const accessToken = loginRes.body.accessToken;

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // Active access token must now be rejected because its session was revoked
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);
  });
});
