import { INestApplication, MiddlewareConsumer, Module, NestModule, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { InstituteStatus, PlanType } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { hashPassword } from '../src/auth/utils/password.util';
import { LoggerModule } from '../src/common/logger/logger.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { TenantResolutionMiddleware } from '../src/tenancy/middleware/tenant-resolution.middleware';
import { TenancyModule } from '../src/tenancy/tenancy.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    LoggerModule,
    PrismaModule,
    AuthModule,
    TenancyModule,
  ],
})
class TestTenancyAppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TenantResolutionMiddleware).forRoutes('*');
  }
}

describe('Multi-Tenant Isolation Integration (Institute A vs Institute B)', () => {
  let app: INestApplication;

  const tenantAId = '11111111-1111-1111-1111-111111111111';
  const tenantBId = '22222222-2222-2222-2222-222222222222';
  const ownerAId = '33333333-3333-3333-3333-333333333333';
  const courseAId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const courseBId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const pass = 'Chemistry@2026';

  let rlsCalls: Array<{ tenantId: string | null; bypass: boolean }> = [];

  beforeEach(async () => {
    rlsCalls = [];
    const passHash = hashPassword(pass);

    const institutes = [
      {
        id: tenantAId,
        slug: 'naushad-chemistry',
        name: 'Naushad Chemistry Classes',
        status: InstituteStatus.ACTIVE,
        planType: PlanType.WHITE_LABEL,
        deletedAt: null,
        whiteLabelSetting: {
          tenantId: tenantAId,
          appName: 'Naushad Chemistry Classes',
          primaryColor: '#0F766E',
          secondaryColor: '#134E4A',
          logoUrl: 'https://cdn.example.com/naushad-logo.png',
          faviconUrl: null,
          splashScreenUrl: 'https://cdn.example.com/naushad-splash.png',
          androidPackageId: 'com.naushadchemistry.app',
        },
      },
      {
        id: tenantBId,
        slug: 'apex-physics',
        name: 'Apex Physics Academy',
        status: InstituteStatus.ACTIVE,
        planType: PlanType.SAAS,
        deletedAt: null,
        whiteLabelSetting: {
          tenantId: tenantBId,
          appName: 'Apex Physics',
          primaryColor: '#1D4ED8',
          secondaryColor: '#1E3A8A',
          logoUrl: null,
          faviconUrl: null,
          splashScreenUrl: null,
          androidPackageId: null,
        },
      },
    ];

    const users = [
      {
        id: ownerAId,
        tenantId: tenantAId,
        email: 'owner@naushad.local',
        phone: '+919800000001',
        fullName: 'Prof. Naushad',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: {
          slug: 'institute_owner',
          permissions: [
            { permission: { code: 'institute:manage' } },
            { permission: { code: 'whitelabel:manage' } },
            { permission: { code: 'payment:read' } },
          ],
        },
      },
    ];

    const students = [
      { id: 'stu-a', tenantId: tenantAId, deletedAt: null, user: { id: 'u-a', fullName: 'Aarav (Naushad)', email: 'aarav@naushad.local', phone: '+911111111111' } },
      { id: 'stu-b', tenantId: tenantBId, deletedAt: null, user: { id: 'u-b', fullName: 'Rohan (Apex)', email: 'rohan@apex.local', phone: '+912222222222' } },
    ];

    const teachers = [
      { id: 'tea-a', tenantId: tenantAId, deletedAt: null, user: { id: 'ut-a', fullName: 'Naushad Sir', email: 'naushad@naushad.local' } },
      { id: 'tea-b', tenantId: tenantBId, deletedAt: null, user: { id: 'ut-b', fullName: 'Verma Sir', email: 'verma@apex.local' } },
    ];

    const courses = [
      { id: courseAId, tenantId: tenantAId, title: 'Organic Chemistry Mastery', deletedAt: null },
      { id: courseBId, tenantId: tenantBId, title: 'Electrodynamics Pro', deletedAt: null },
    ];

    const payments = [
      { id: 'pay-a', tenantId: tenantAId, amountPaise: 349900, status: 'CAPTURED' },
      { id: 'pay-b', tenantId: tenantBId, amountPaise: 599900, status: 'CAPTURED' },
    ];

    const studyMaterials = [
      { id: 'mat-a', tenantId: tenantAId, title: 'GOC Notes PDF', deletedAt: null },
      { id: 'mat-b', tenantId: tenantBId, title: 'Gauss Law PDF', deletedAt: null },
    ];

    const settings = [
      { id: 'set-a', tenantId: tenantAId, timezone: 'Asia/Kolkata', currency: 'INR', maxConcurrentDevices: 2 },
      { id: 'set-b', tenantId: tenantBId, timezone: 'Asia/Kolkata', currency: 'INR', maxConcurrentDevices: 1 },
    ];

    const sessions: any[] = [];

    const prismaInMemory: any = {
      institute: {
        findFirst: jest.fn(async ({ where }: any) => institutes.find((i) => i.slug === where.slug) ?? null),
        findUnique: jest.fn(async ({ where }: any) => institutes.find((i) => i.id === where.id) ?? null),
        findMany: jest.fn(async () => institutes),
      },
      domain: {
        findUnique: jest.fn(async ({ where }: any) => {
          if (where.hostname === 'classes.naushadchemistry.com') {
            return { institute: institutes[0] };
          }
          if (where.hostname === 'learn.apexphysics.com') {
            return { institute: institutes[1] };
          }
          return null;
        }),
        findMany: jest.fn(async () => []),
      },
      user: {
        findFirst: jest.fn(async ({ where }: any) => {
          return users.find((u) => u.tenantId === where.tenantId && u.email === where.email) ?? null;
        }),
        update: jest.fn(async () => ({})),
      },
      userSession: {
        create: jest.fn(async ({ data }: any) => {
          const s = { ...data, revokedAt: null };
          sessions.push(s);
          return s;
        }),
        findUnique: jest.fn(async ({ where }: any) => {
          const s = sessions.find((item) => item.id === where.id);
          return s ? { ...s, user: users.find((u) => u.id === s.userId) } : null;
        }),
      },
      loginHistory: { create: jest.fn(async () => ({})) },
      instituteSetting: {
        findUnique: jest.fn(async ({ where }: any) => settings.find((s) => s.tenantId === where.tenantId) ?? null),
      },
      whiteLabelSetting: {
        findUnique: jest.fn(async ({ where }: any) => institutes.find((i) => i.id === where.tenantId)?.whiteLabelSetting ?? null),
      },
      student: {
        findMany: jest.fn(async ({ where }: any) => students.filter((s) => s.tenantId === where.tenantId)),
      },
      teacher: {
        findMany: jest.fn(async ({ where }: any) => teachers.filter((t) => t.tenantId === where.tenantId)),
      },
      course: {
        findMany: jest.fn(async ({ where }: any) => courses.filter((c) => c.tenantId === where.tenantId)),
        findFirst: jest.fn(async ({ where }: any) => courses.find((c) => c.id === where.id && c.tenantId === where.tenantId) ?? null),
      },
      payment: {
        findMany: jest.fn(async ({ where }: any) => payments.filter((p) => p.tenantId === where.tenantId)),
      },
      studyMaterial: {
        findMany: jest.fn(async ({ where }: any) => studyMaterials.filter((m) => m.tenantId === where.tenantId)),
      },
      withTenantContext: jest.fn(async (tenantId: string | null, fn: (tx: any) => Promise<any>, options?: { bypassRls?: boolean }) => {
        rlsCalls.push({ tenantId, bypass: Boolean(options?.bypassRls) });
        return fn(prismaInMemory);
      }),
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaInMemory)),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [TestTenancyAppModule],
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

  it('supports SaaS institute directory and White-Label custom domain branding resolution', async () => {
    const dirRes = await request(app.getHttpServer())
      .get('/api/v1/tenancy/public/institutes')
      .expect(200);

    expect(dirRes.body).toHaveLength(2);
    expect(dirRes.body.map((i: any) => i.slug)).toEqual(['naushad-chemistry', 'apex-physics']);

    const wlRes = await request(app.getHttpServer())
      .get('/api/v1/tenancy/public/resolve')
      .set('Host', 'classes.naushadchemistry.com')
      .expect(200);

    expect(wlRes.body.slug).toBe('naushad-chemistry');
    expect(wlRes.body.whiteLabelSetting.appName).toBe('Naushad Chemistry Classes');
    expect(wlRes.body.whiteLabelSetting.androidPackageId).toBe('com.naushadchemistry.app');
  });

  it('strictly isolates Institute A from Institute B across students, courses, payments, teachers, materials, and settings', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({
        email: 'owner@naushad.local',
        password: pass,
        instituteSlug: 'naushad-chemistry',
      })
      .expect(200);

    const tokenA = loginRes.body.accessToken;

    // 1. Students, Teachers, Courses, Payments, Study Materials, Settings only return Institute A data
    const [studentsRes, teachersRes, coursesRes, paymentsRes, materialsRes, settingsRes] = await Promise.all([
      request(app.getHttpServer()).get('/api/v1/tenancy/workspace/students').set('Authorization', `Bearer ${tokenA}`).expect(200),
      request(app.getHttpServer()).get('/api/v1/tenancy/workspace/teachers').set('Authorization', `Bearer ${tokenA}`).expect(200),
      request(app.getHttpServer()).get('/api/v1/tenancy/workspace/courses').set('Authorization', `Bearer ${tokenA}`).expect(200),
      request(app.getHttpServer()).get('/api/v1/tenancy/workspace/payments').set('Authorization', `Bearer ${tokenA}`).expect(200),
      request(app.getHttpServer()).get('/api/v1/tenancy/workspace/study-materials').set('Authorization', `Bearer ${tokenA}`).expect(200),
      request(app.getHttpServer()).get('/api/v1/tenancy/settings').set('Authorization', `Bearer ${tokenA}`).expect(200),
    ]);

    expect(studentsRes.body).toHaveLength(1);
    expect(studentsRes.body[0].tenantId).toBe(tenantAId);
    expect(teachersRes.body).toHaveLength(1);
    expect(teachersRes.body[0].tenantId).toBe(tenantAId);
    expect(coursesRes.body).toHaveLength(1);
    expect(coursesRes.body[0].id).toBe(courseAId);
    expect(paymentsRes.body).toHaveLength(1);
    expect(paymentsRes.body[0].tenantId).toBe(tenantAId);
    expect(materialsRes.body).toHaveLength(1);
    expect(materialsRes.body[0].tenantId).toBe(tenantAId);
    expect(settingsRes.body.tenantId).toBe(tenantAId);

    // Every DB call ran inside withTenantContext(tenantAId, ..., bypass=false)
    expect(rlsCalls.every((c) => c.tenantId === tenantAId && c.bypass === false)).toBe(true);

    // 2. Direct ID lookup of Institute B's course is blocked (404 Not Found in Institute A)
    await request(app.getHttpServer())
      .get(`/api/v1/tenancy/workspace/courses/${courseBId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(404);

    // 3. Spoofing Institute B's tenantId header, slug header, or custom domain Host is rejected (403 Forbidden)
    await request(app.getHttpServer())
      .get('/api/v1/tenancy/workspace/courses')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-tenant-id', tenantBId)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/tenancy/workspace/courses')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-tenant-slug', 'apex-physics')
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/tenancy/workspace/courses')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Host', 'learn.apexphysics.com')
      .expect(403);
  });
});
