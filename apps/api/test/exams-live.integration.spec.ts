import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { DifficultyLevel, InstituteStatus, LiveProvider, QuestionType } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { hashPassword } from '../src/auth/utils/password.util';
import { LoggerModule } from '../src/common/logger/logger.module';
import { ExamsLiveModule } from '../src/exams-live/exams-live.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Examinations & Live Classes Integration', () => {
  let app: INestApplication;
  const tenantId = '11111111-1111-1111-1111-111111111111';
  const courseId = '22222222-2222-4222-8222-222222222222';
  const adminId = '33333333-3333-3333-3333-333333333333';
  const stu1UserId = '44444444-4444-4444-4444-444444444444';
  const stu2UserId = '55555555-5555-5555-5555-555555555555';
  const pass = 'ExamPass@2026';

  beforeEach(async () => {
    const passHash = hashPassword(pass);
    const users = [
      {
        id: adminId,
        tenantId,
        email: 'admin@naushad.local',
        fullName: 'Naushad Admin',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: { slug: 'institute_admin', permissions: [{ permission: { code: 'test:write' } }] },
      },
      {
        id: stu1UserId,
        tenantId,
        email: 'stu1@naushad.local',
        fullName: 'Aarav',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: { slug: 'student', permissions: [{ permission: { code: 'test:attempt' } }] },
      },
      {
        id: stu2UserId,
        tenantId,
        email: 'stu2@naushad.local',
        fullName: 'Riya',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: { slug: 'student', permissions: [{ permission: { code: 'test:attempt' } }] },
      },
    ];
    const students = [
      { id: 'stu-1', tenantId, userId: stu1UserId, deletedAt: null, user: { fullName: 'Aarav' } },
      { id: 'stu-2', tenantId, userId: stu2UserId, deletedAt: null, user: { fullName: 'Riya' } },
    ];
    const sessions: any[] = [];
    const tests: any[] = [];
    const questions: any[] = [];
    const testQuestions: any[] = [];
    const attempts: any[] = [];
    const results: any[] = [];
    const liveClasses: any[] = [];
    const attendances: any[] = [];
    const notifications: any[] = [];

    const prismaMock: any = {
      institute: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.slug === 'naushad-chemistry' ? { id: tenantId, slug: 'naushad-chemistry', name: 'Naushad', status: InstituteStatus.ACTIVE } : null,
        ),
      },
      domain: { findUnique: jest.fn(async () => null) },
      user: {
        findFirst: jest.fn(async ({ where }: any) => users.find((u) => u.tenantId === where.tenantId && u.email === where.email) ?? null),
        update: jest.fn(async () => ({})),
      },
      student: {
        findFirst: jest.fn(async ({ where }: any) => students.find((s) => s.tenantId === where.tenantId && s.userId === where.userId) ?? null),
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
        findFirst: jest.fn(async ({ where }: any) => (where.id === courseId && where.tenantId === tenantId ? { id: courseId, tenantId } : null)),
      },
      enrollment: {
        findMany: jest.fn(async () => [{ student: { userId: stu1UserId } }]),
        findFirst: jest.fn(async ({ where }: any) => (where.studentId === 'stu-1' && where.courseId === courseId ? { id: 'enr-1' } : null)),
      },
      notification: {
        createMany: jest.fn(async ({ data }: any) => {
          notifications.push(...data);
          return { count: data.length };
        }),
      },
      test: {
        create: jest.fn(async ({ data }: any) => {
          const t = { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', ...data, deletedAt: null };
          tests.push(t);
          return t;
        }),
        findFirst: jest.fn(async ({ where }: any) => {
          const t = tests.find((item) => item.id === where.id && item.tenantId === where.tenantId);
          if (!t) return null;
          return {
            ...t,
            questions: testQuestions
              .filter((tq) => tq.testId === t.id)
              .map((tq) => ({ ...tq, question: questions.find((q) => q.id === tq.questionId) })),
          };
        }),
      },
      question: {
        create: jest.fn(async ({ data }: any) => {
          const qId = `bbbbbbbb-bbbb-4bbb-8bbb-00000000000${questions.length + 1}`;
          const opts = (data.options?.create ?? []).map((o: any, idx: number) => ({
            id: `cccccccc-cccc-4ccc-8ccc-0000000000${questions.length + 1}${idx}`,
            ...o,
          }));
          const q = { id: qId, ...data, options: opts };
          questions.push(q);
          return q;
        }),
      },
      testQuestion: {
        upsert: jest.fn(async ({ create }: any) => {
          const tq = { id: `tq-${testQuestions.length + 1}`, ...create };
          testQuestions.push(tq);
          return tq;
        }),
      },
      testAttempt: {
        findFirst: jest.fn(async ({ where }: any) => attempts.find((a) => a.testId === where.testId && a.studentId === where.studentId && a.status === 'IN_PROGRESS') ?? null),
        create: jest.fn(async ({ data }: any) => {
          const a = { id: `att-${attempts.length + 1}`, ...data };
          attempts.push(a);
          return a;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const a = attempts.find((item) => item.id === where.id);
          if (a) Object.assign(a, data);
          return a;
        }),
      },
      result: {
        create: jest.fn(async ({ data }: any) => {
          const r = { id: `res-${results.length + 1}`, ...data, createdAt: new Date(), student: students.find((s) => s.id === data.studentId) };
          results.push(r);
          return r;
        }),
        findMany: jest.fn(async ({ where }: any) =>
          results
            .filter((r) => r.tenantId === where.tenantId && r.testId === where.testId)
            .sort((a, b) => Number(b.score) - Number(a.score)),
        ),
        update: jest.fn(async ({ where, data }: any) => {
          const r = results.find((item) => item.id === where.id);
          if (r) Object.assign(r, data);
          return r;
        }),
      },
      liveClass: {
        create: jest.fn(async ({ data }: any) => {
          const lc = { id: 'dddddddd-dddd-dddd-dddd-dddddddddddd', ...data, deletedAt: null };
          liveClasses.push(lc);
          return lc;
        }),
        findFirst: jest.fn(async ({ where }: any) => liveClasses.find((l) => l.id === where.id && l.tenantId === where.tenantId) ?? null),
        update: jest.fn(async ({ where, data }: any) => {
          const l = liveClasses.find((item) => item.id === where.id);
          if (l) Object.assign(l, data);
          return l;
        }),
      },
      liveAttendance: {
        upsert: jest.fn(async ({ create }: any) => {
          const att = { id: `latt-${attendances.length + 1}`, ...create, joinedAt: new Date() };
          attendances.push(att);
          return att;
        }),
        findMany: jest.fn(async ({ where }: any) => attendances.filter((a) => a.liveClassId === where.liveClassId)),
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
        ExamsLiveModule,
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

  it('evaluates multi-correct & negative-marked randomized tests, computes ranks, and enforces live class enrollment & recording', async () => {
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'admin@naushad.local', password: pass, instituteSlug: 'naushad-chemistry' })
      .expect(200);
    const adminToken = adminLogin.body.accessToken;

    const stu1Login = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'stu1@naushad.local', password: pass, instituteSlug: 'naushad-chemistry' })
      .expect(200);
    const stu1Token = stu1Login.body.accessToken;

    const stu2Login = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'stu2@naushad.local', password: pass, instituteSlug: 'naushad-chemistry' })
      .expect(200);
    const stu2Token = stu2Login.body.accessToken;

    // 1. Create randomized test & multi-correct MCQ question
    const testRes = await request(app.getHttpServer())
      .post('/api/v1/exams-live/tests')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Multi-Correct Chem Test', durationMinutes: 30, totalMarks: 4, negativeMarking: 1, randomizeQuestions: true })
      .expect(201);

    const qRes = await request(app.getHttpServer())
      .post('/api/v1/exams-live/questions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        questionType: QuestionType.MULTI_MCQ,
        difficulty: DifficultyLevel.HARD,
        promptText: 'Select all nucleophiles:',
        marks: 4,
        negativeMarks: 1,
        options: [
          { label: 'A', optionText: 'OH-', isCorrect: true },
          { label: 'B', optionText: 'CN-', isCorrect: true },
          { label: 'C', optionText: 'BF3', isCorrect: false },
        ],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/exams-live/tests/${testRes.body.id}/questions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ questionIds: [qRes.body.id] })
      .expect(201);

    const correctOptIds = qRes.body.options.filter((o: any) => o.isCorrect).map((o: any) => o.id);
    const wrongOptId = qRes.body.options.find((o: any) => !o.isCorrect).id;

    // Student 1 answers both correct options -> +4, Student 2 answers wrong -> -1 (autoSubmitted)
    await request(app.getHttpServer())
      .post(`/api/v1/exams-live/student/tests/${testRes.body.id}/start`)
      .set('Authorization', `Bearer ${stu1Token}`)
      .expect(201);

    const sub1 = await request(app.getHttpServer())
      .post(`/api/v1/exams-live/student/tests/${testRes.body.id}/submit`)
      .set('Authorization', `Bearer ${stu1Token}`)
      .send({ answers: { [qRes.body.id]: correctOptIds } })
      .expect(201);
    expect(sub1.body.score).toBe(4);
    expect(sub1.body.rank).toBe(1);

    const sub2 = await request(app.getHttpServer())
      .post(`/api/v1/exams-live/student/tests/${testRes.body.id}/submit`)
      .set('Authorization', `Bearer ${stu2Token}`)
      .send({ answers: { [qRes.body.id]: [wrongOptId] }, autoSubmitted: true })
      .expect(201);
    expect(sub2.body.score).toBe(-1);
    expect(sub2.body.rank).toBe(2);

    const anaRes = await request(app.getHttpServer())
      .get(`/api/v1/exams-live/tests/${testRes.body.id}/analytics`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(anaRes.body.highestScore).toBe(4);
    expect(anaRes.body.averageScore).toBe(1.5);

    // 2. Schedule Live Class -> notifies enrolled Student 1 -> blocks unenrolled Student 2 -> tracks Student 1 attendance & recording
    const liveRes = await request(app.getHttpServer())
      .post('/api/v1/exams-live/live-classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        courseId,
        title: 'Live Reaction Mechanisms',
        provider: LiveProvider.LIVEKIT,
        scheduledAt: new Date(Date.now() + 3600000).toISOString(),
      })
      .expect(201);
    expect(liveRes.body.notifiedStudents).toBe(1);

    await request(app.getHttpServer())
      .patch(`/api/v1/exams-live/live-classes/${liveRes.body.liveClass.id}/recording`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ recordingVideoId: 'bunny-rec-999' })
      .expect(200);

    // Unenrolled Student 2 is blocked (403)
    await request(app.getHttpServer())
      .post(`/api/v1/exams-live/student/live-classes/${liveRes.body.liveClass.id}/join`)
      .set('Authorization', `Bearer ${stu2Token}`)
      .expect(403);

    // Enrolled Student 1 joins, attendance is recorded, and signed recording URL is returned
    const joinRes = await request(app.getHttpServer())
      .post(`/api/v1/exams-live/student/live-classes/${liveRes.body.liveClass.id}/join`)
      .set('Authorization', `Bearer ${stu1Token}`)
      .expect(201);
    expect(joinRes.body.recordingUrl).toContain('bunny-rec-999/playlist.m3u8?token=');
  });
});
