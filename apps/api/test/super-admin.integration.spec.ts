import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { BillingCycle, InstituteStatus, SubscriptionPlanTier } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { hashPassword } from '../src/auth/utils/password.util';
import { LoggerModule } from '../src/common/logger/logger.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { SuperAdminModule } from '../src/super-admin/super-admin.module';

describe('Super Admin API Integration', () => {
  let app: INestApplication;
  const superAdminId = '10000000-0000-0000-0000-000000000001';
  const ownerId = '20000000-0000-0000-0000-000000000002';
  const tenantId = '30000000-0000-0000-0000-000000000003';
  const pass = 'SuperAdmin@2026';

  beforeEach(async () => {
    const passHash = hashPassword(pass);
    const users = [
      {
        id: superAdminId,
        tenantId: null,
        email: 'superadmin@lmsplatform.local',
        phone: null,
        fullName: 'Platform Super Admin',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: null,
        role: {
          slug: 'super_admin',
          permissions: [{ permission: { code: 'platform:manage' } }],
        },
      },
      {
        id: ownerId,
        tenantId,
        email: 'owner@naushad.local',
        phone: null,
        fullName: 'Naushad Owner',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: {
          slug: 'institute_owner',
          permissions: [{ permission: { code: 'institute:manage' } }],
        },
      },
    ];
    const sessions: any[] = [];

    const prismaMock: any = {
      institute: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.slug === 'naushad-chemistry'
            ? { id: tenantId, slug: 'naushad-chemistry', name: 'Naushad Chemistry', status: InstituteStatus.ACTIVE }
            : null,
        ),
        count: jest.fn(async ({ where }: any) => (where?.status === InstituteStatus.SUSPENDED ? 0 : 1)),
        findMany: jest.fn(async () => [
          { id: tenantId, name: 'Naushad Chemistry', slug: 'naushad-chemistry', status: InstituteStatus.ACTIVE, _count: { students: 120, courses: 4, teachers: 3 }, subscriptions: [] },
        ]),
      },
      domain: { findUnique: jest.fn(async () => null) },
      user: {
        findFirst: jest.fn(async ({ where }: any) =>
          users.find((u) => u.tenantId === where.tenantId && u.email === where.email) ?? null,
        ),
        update: jest.fn(async () => ({})),
      },
      userSession: {
        create: jest.fn(async ({ data }: any) => {
          const s = { ...data, revokedAt: null };
          sessions.push(s);
          return s;
        }),
        findUnique: jest.fn(async ({ where }: any) => {
          const s = sessions.find((i) => i.id === where.id);
          return s ? { ...s, user: users.find((u) => u.id === s.userId) } : null;
        }),
      },
      loginHistory: { create: jest.fn(async () => ({})) },
      student: { count: jest.fn(async () => 120) },
      subscription: {
        count: jest.fn(async () => 1),
        findMany: jest.fn(async () => [
          { amountPaise: 999900, billingCycle: BillingCycle.MONTHLY, planTier: SubscriptionPlanTier.WHITE_LABEL_PRO, createdAt: new Date() },
        ]),
      },
      studyMaterial: {
        aggregate: jest.fn(async () => ({ _sum: { fileSizeBytes: 1048576 } })),
      },
      auditLog: { findMany: jest.fn(async () => []) },
      platformSetting: {
        upsert: jest.fn(async () => ({ key: 'default', platformName: 'LMS SaaS Platform', supportEmail: 'support@lms.local', defaultTrialDays: 14, maxVideoUploadMb: 2048, maintenanceMode: false, allowSelfRegistration: true })),
      },
      withTenantContext: jest.fn(async (_tid: string | null, fn: (tx: any) => Promise<any>) => fn(prismaMock)),
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
        LoggerModule,
        PrismaModule,
        AuthModule,
        SuperAdminModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('allows SUPER_ADMIN to read live dashboard metrics and institutes, while blocking INSTITUTE_OWNER', async () => {
    const saLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'superadmin@lmsplatform.local', password: pass })
      .expect(200);

    const dashRes = await request(app.getHttpServer())
      .get('/api/v1/super-admin/dashboard')
      .set('Authorization', `Bearer ${saLogin.body.accessToken}`)
      .expect(200);

    expect(dashRes.body.metrics.totalInstitutes).toBe(1);
    expect(dashRes.body.metrics.totalStudents).toBe(120);
    expect(dashRes.body.metrics.monthlyRevenuePaise).toBe(999900);
    expect(dashRes.body.metrics.annualRevenuePaise).toBe(999900 * 12);

    const instRes = await request(app.getHttpServer())
      .get('/api/v1/super-admin/institutes?page=1&pageSize=10')
      .set('Authorization', `Bearer ${saLogin.body.accessToken}`)
      .expect(200);

    expect(instRes.body.items).toHaveLength(1);
    expect(instRes.body.total).toBe(1);

    // Institute Owner must be rejected with 403 Forbidden
    const ownerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'owner@naushad.local', password: pass, instituteSlug: 'naushad-chemistry' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/super-admin/dashboard')
      .set('Authorization', `Bearer ${ownerLogin.body.accessToken}`)
      .expect(403);
  });
});

