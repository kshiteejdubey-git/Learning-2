import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { InstituteStatus } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { hashPassword } from '../src/auth/utils/password.util';
import { LoggerModule } from '../src/common/logger/logger.module';
import { InstituteAdminModule } from '../src/institute-admin/institute-admin.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Institute Admin API Integration (Tenant Isolation)', () => {
  let app: INestApplication;
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const adminAId = '33333333-3333-3333-3333-333333333333';
  const studentAId = '44444444-4444-4444-4444-444444444444';
  const studentBId = '55555555-5555-5555-5555-555555555555';
  const pass = 'Institute@2026';

  beforeEach(async () => {
    const passHash = hashPassword(pass);
    const users = [
      {
        id: adminAId,
        tenantId: tenantA,
        email: 'admin@naushad.local',
        phone: null,
        fullName: 'Naushad Admin',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: { slug: 'institute_admin', permissions: [{ permission: { code: 'institute:manage' } }] },
      },
    ];
    const students = [
      { id: studentAId, tenantId: tenantA, userId: 'ua', rollNumber: 'NCC-1', deletedAt: null, user: { id: 'ua', fullName: 'Aarav', email: 'a@n.local' } },
      { id: studentBId, tenantId: tenantB, userId: 'ub', rollNumber: 'APX-1', deletedAt: null, user: { id: 'ub', fullName: 'Rohan', email: 'r@a.local' } },
    ];
    const sessions: any[] = [];

    const prismaMock: any = {
      institute: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.slug === 'naushad-chemistry'
            ? { id: tenantA, slug: 'naushad-chemistry', name: 'Naushad Chemistry', status: InstituteStatus.ACTIVE }
            : null,
        ),
        findUnique: jest.fn(async () => ({ id: tenantA, name: 'Naushad Chemistry', slug: 'naushad-chemistry', status: InstituteStatus.ACTIVE })),
      },
      domain: { findUnique: jest.fn(async () => null) },
      role: { findFirst: jest.fn(async () => ({ id: 'role-stu', slug: 'student' })) },
      user: {
        findFirst: jest.fn(async ({ where }: any) =>
          users.find((u) => u.tenantId === where.tenantId && u.email === where.email) ?? null,
        ),
        create: jest.fn(async ({ data }: any) => ({ id: `u-${Date.now()}`, ...data })),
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
      student: {
        count: jest.fn(async ({ where }: any) => students.filter((s) => s.tenantId === where.tenantId && !s.deletedAt).length),
        findMany: jest.fn(async ({ where }: any) => students.filter((s) => s.tenantId === where.tenantId && !s.deletedAt)),
        findFirst: jest.fn(async ({ where }: any) => students.find((s) => s.id === where.id && s.tenantId === where.tenantId && !s.deletedAt) ?? null),
        create: jest.fn(async ({ data }: any) => {
          const s = { id: `stu-${students.length + 1}`, ...data, deletedAt: null };
          students.push(s);
          return s;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const s = students.find((item) => item.id === where.id);
          if (s) Object.assign(s, data);
          return s;
        }),
      },
      teacher: { count: jest.fn(async () => 1) },
      course: { count: jest.fn(async () => 2) },
      enrollment: { count: jest.fn(async () => 10) },
      liveClass: { count: jest.fn(async () => 1) },
      test: { count: jest.fn(async () => 1) },
      payment: { aggregate: jest.fn(async () => ({ _sum: { amountPaise: 349900 } })) },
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
        InstituteAdminModule,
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

  it('allows Institute A Admin to manage own students and CSV import, while blocking Institute B student mutations', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'admin@naushad.local', password: pass, instituteSlug: 'naushad-chemistry' })
      .expect(200);

    const token = loginRes.body.accessToken;

    // Overview & students strictly scoped to Tenant A
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/institute-admin/students')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].id).toBe(studentAId);

    // CSV import creates students in Tenant A
    const importRes = await request(app.getHttpServer())
      .post('/api/v1/institute-admin/students/import-csv')
      .set('Authorization', `Bearer ${token}`)
      .send({
        students: [
          { fullName: 'Priya Verma', email: 'priya@n.local', rollNumber: 'NCC-2' },
          { fullName: 'Kabir Singh', email: 'kabir@n.local', rollNumber: 'NCC-3' },
        ],
      })
      .expect(201);
    expect(importRes.body.importedCount).toBe(2);

    // Attempting to delete Institute B's student must return 404 (not found in Tenant A)
    await request(app.getHttpServer())
      .delete(`/api/v1/institute-admin/students/${studentBId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });
});

