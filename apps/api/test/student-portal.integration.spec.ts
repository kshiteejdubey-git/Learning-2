import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { DiscountType, InstituteStatus } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { LoggerModule } from '../src/common/logger/logger.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { StudentPortalModule } from '../src/student-portal/student-portal.module';

describe('Student Learning Portal Integration', () => {
  let app: INestApplication;
  const tenantId = '11111111-1111-1111-1111-111111111111';
  const courseId = '22222222-2222-2222-2222-222222222222';
  const lessonId = '33333333-3333-3333-3333-333333333333';
  const testId = '44444444-4444-4444-4444-444444444444';
  const qId = '55555555-5555-5555-5555-555555555555';
  const optCorrectId = '66666666-6666-6666-6666-666666666666';

  beforeEach(async () => {
    const users: any[] = [];
    const students: any[] = [];
    const sessions: any[] = [];
    const enrollments: any[] = [];
    const orders: any[] = [];
    const payments: any[] = [];
    const progresses: any[] = [];
    const attempts: any[] = [];
    const results: any[] = [];

    const institute = {
      id: tenantId,
      slug: 'naushad-chemistry',
      name: 'Naushad Chemistry Classes',
      status: InstituteStatus.ACTIVE,
      planType: 'WHITE_LABEL',
      whiteLabelSetting: { appName: 'Naushad Chemistry Classes', primaryColor: '#0F766E' },
    };

    const course = {
      id: courseId,
      tenantId,
      slug: 'organic-chemistry',
      title: 'Organic Chemistry Mastery',
      priceInPaise: 500000,
      discountPriceInPaise: 400000,
      validityDays: 365,
      isPublished: true,
      deletedAt: null,
      subjects: [{ chapters: [{ lessons: [{ id: lessonId, title: 'GOC 1', type: 'VIDEO' }] }] }],
    };

    const prismaMock: any = {
      institute: {
        findFirst: jest.fn(async ({ where }: any) => (!where.slug || where.slug === 'naushad-chemistry' ? institute : null)),
        findUnique: jest.fn(async () => institute),
      },
      domain: { findUnique: jest.fn(async () => null) },
      category: { findMany: jest.fn(async () => []) },
      role: {
        findFirst: jest.fn(async () => ({ id: 'role-student', slug: 'student', permissions: [{ permission: { code: 'course:read' } }] })),
      },
      user: {
        findFirst: jest.fn(async ({ where }: any) => users.find((u) => u.tenantId === where.tenantId && u.email === where.email) ?? null),
        create: jest.fn(async ({ data }: any) => {
          const u = {
            id: `u-${users.length + 1}`,
            ...data,
            isActive: true,
            isSuspended: false,
            suspendedReason: null,
            deletedAt: null,
            institute: { status: InstituteStatus.ACTIVE },
            role: { slug: 'student', permissions: [{ permission: { code: 'course:read' } }] },
          };
          users.push(u);
          return u;
        }),
        update: jest.fn(async () => ({})),
      },
      student: {
        findFirst: jest.fn(async ({ where }: any) => students.find((s) => s.tenantId === where.tenantId && s.userId === where.userId) ?? null),
        create: jest.fn(async ({ data }: any) => {
          const s = { id: `stu-${students.length + 1}`, ...data, deletedAt: null };
          students.push(s);
          return s;
        }),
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
      course: {
        findMany: jest.fn(async () => [course]),
        findFirst: jest.fn(async ({ where }: any) => (where.id === courseId || where.slug === 'organic-chemistry' ? course : null)),
      },
      coupon: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.code === 'NAUSHAD20'
            ? { id: 'cpn-1', tenantId, code: 'NAUSHAD20', discountType: DiscountType.PERCENTAGE, discountValue: 20 }
            : null,
        ),
        update: jest.fn(async () => ({})),
      },
      order: {
        create: jest.fn(async ({ data }: any) => {
          const o = { id: `ord-${orders.length + 1}`, ...data };
          orders.push(o);
          return o;
        }),
        findMany: jest.fn(async () => orders),
      },
      payment: {
        create: jest.fn(async ({ data }: any) => {
          const p = { id: `pay-${payments.length + 1}`, ...data };
          payments.push(p);
          return p;
        }),
      },
      enrollment: {
        findFirst: jest.fn(async ({ where }: any) => enrollments.find((e) => e.studentId === where.studentId && e.courseId === where.courseId) ?? null),
        findMany: jest.fn(async () => enrollments.map((e) => ({ ...e, course }))),
        create: jest.fn(async ({ data }: any) => {
          const e = { id: `enr-${enrollments.length + 1}`, ...data };
          enrollments.push(e);
          return e;
        }),
      },
      lessonProgress: {
        findMany: jest.fn(async () => progresses),
        upsert: jest.fn(async ({ create, update }: any) => {
          const existing = progresses.find((p) => p.lessonId === create.lessonId);
          if (existing) {
            Object.assign(existing, update);
            return existing;
          }
          progresses.push(create);
          return create;
        }),
      },
      notification: { findMany: jest.fn(async () => []) },
      liveClass: { findMany: jest.fn(async () => []) },
      test: {
        findFirst: jest.fn(async () => ({
          id: testId,
          tenantId,
          title: 'GOC Mock 1',
          negativeMarking: 1,
          questions: [
            {
              marksOverride: null,
              question: {
                id: qId,
                marks: 4,
                negativeMarks: 1,
                options: [
                  { id: optCorrectId, isCorrect: true },
                  { id: '77777777-7777-7777-7777-777777777777', isCorrect: false },
                ],
              },
            },
          ],
        })),
      },
      testAttempt: {
        findFirst: jest.fn(async () => attempts[0] ?? null),
        create: jest.fn(async ({ data }: any) => {
          const a = { id: `att-${attempts.length + 1}`, ...data };
          attempts.push(a);
          return a;
        }),
        update: jest.fn(async () => ({})),
      },
      result: {
        create: jest.fn(async ({ data }: any) => {
          const r = { id: `res-${results.length + 1}`, ...data };
          results.push(r);
          return r;
        }),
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
        StudentPortalModule,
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

  it('registers student, enrolls with coupon, tracks progress, and evaluates test attempt', async () => {
    // 1. Self-register
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/student/auth/register')
      .send({
        fullName: 'Aarav Sharma',
        email: 'aarav.new@naushad.local',
        password: 'StrongPass@2026',
        instituteSlug: 'naushad-chemistry',
      })
      .expect(201);

    const token = regRes.body.accessToken;
    expect(token).toBeDefined();

    // 2. Enroll with 20% coupon (400000 -> 320000 paise)
    const enrollRes = await request(app.getHttpServer())
      .post(`/api/v1/student/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${token}`)
      .send({ couponCode: 'NAUSHAD20' })
      .expect(201);

    expect(enrollRes.body.order.netAmountPaise).toBe(320000);

    // 3. Update lesson progress -> My Learning reflects 100%
    await request(app.getHttpServer())
      .post(`/api/v1/student/lessons/${lessonId}/progress`)
      .set('Authorization', `Bearer ${token}`)
      .send({ watchedSeconds: 1800, completed: true })
      .expect(201);

    const learningRes = await request(app.getHttpServer())
      .get('/api/v1/student/my-learning')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(learningRes.body.courses[0].progressPct).toBe(100);

    // 4. Submit test & verify score
    const submitRes = await request(app.getHttpServer())
      .post(`/api/v1/student/tests/${testId}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ answers: { [qId]: optCorrectId } })
      .expect(201);

    expect(submitRes.body.score).toBe(4);
    expect(submitRes.body.correctCount).toBe(1);
  });
});

