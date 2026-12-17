import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { InstituteStatus, LessonType, MaterialType, VideoStatus } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { hashPassword } from '../src/auth/utils/password.util';
import { LoggerModule } from '../src/common/logger/logger.module';
import { CoursesModule } from '../src/courses/courses.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Courses & Bunny Stream Integration', () => {
  let app: INestApplication;
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const adminAId = '33333333-3333-3333-3333-333333333333';
  const studentAId = '44444444-4444-4444-4444-444444444444';
  const studentBId = '55555555-5555-5555-5555-555555555555';
  const pass = 'CoursePass@2026';
  const secretBunnyKey = 'super_secret_bunny_api_key_never_leak';

  beforeEach(async () => {
    const passHash = hashPassword(pass);
    const users = [
      {
        id: adminAId,
        tenantId: tenantA,
        email: 'admin@naushad.local',
        fullName: 'Admin A',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: { slug: 'institute_admin', permissions: [{ permission: { code: 'course:write' } }] },
      },
      {
        id: studentAId,
        tenantId: tenantA,
        email: 'studenta@naushad.local',
        fullName: 'Student A',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: { slug: 'student', permissions: [{ permission: { code: 'course:read' } }] },
      },
      {
        id: studentBId,
        tenantId: tenantB,
        email: 'studentb@other.local',
        fullName: 'Student B',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: { slug: 'student', permissions: [{ permission: { code: 'course:read' } }] },
      },
    ];
    const students = [
      { id: 'stu-a', tenantId: tenantA, userId: studentAId, deletedAt: null },
      { id: 'stu-b', tenantId: tenantB, userId: studentBId, deletedAt: null },
    ];
    const sessions: any[] = [];
    const courses: any[] = [];
    const subjects: any[] = [];
    const chapters: any[] = [];
    const lessons: any[] = [];
    const videos: any[] = [];
    const materials: any[] = [];
    const enrollments: any[] = [];

    const prismaMock: any = {
      institute: {
        findFirst: jest.fn(async ({ where }: any) => {
          if (where.slug === 'naushad-chemistry') return { id: tenantA, slug: 'naushad-chemistry', name: 'Naushad', status: InstituteStatus.ACTIVE };
          if (where.slug === 'other-institute') return { id: tenantB, slug: 'other-institute', name: 'Other', status: InstituteStatus.ACTIVE };
          return null;
        }),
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
        create: jest.fn(async ({ data }: any) => {
          const c = { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', ...data, deletedAt: null };
          courses.push(c);
          return c;
        }),
        findFirst: jest.fn(async ({ where }: any) => courses.find((c) => c.id === where.id && c.tenantId === where.tenantId) ?? null),
      },
      subject: {
        create: jest.fn(async ({ data }: any) => {
          const s = { id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', ...data, deletedAt: null };
          subjects.push(s);
          return s;
        }),
        findFirst: jest.fn(async ({ where }: any) => subjects.find((s) => s.id === where.id && s.tenantId === where.tenantId) ?? null),
      },
      chapter: {
        create: jest.fn(async ({ data }: any) => {
          const ch = { id: 'cccccccc-cccc-cccc-cccc-cccccccccccc', ...data, deletedAt: null };
          chapters.push(ch);
          return ch;
        }),
        findFirst: jest.fn(async ({ where }: any) => {
          const ch = chapters.find((c) => c.id === where.id && c.tenantId === where.tenantId);
          if (!ch) return null;
          const subj = subjects.find((s) => s.id === ch.subjectId);
          return { ...ch, subject: subj };
        }),
      },
      lesson: {
        create: jest.fn(async ({ data }: any) => {
          const id = data.type === LessonType.VIDEO ? 'dddddddd-dddd-dddd-dddd-dddddddddddd' : 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
          const l = { id, ...data, deletedAt: null };
          lessons.push(l);
          return l;
        }),
        findFirst: jest.fn(async ({ where }: any) => {
          const l = lessons.find((item) => item.id === where.id && item.tenantId === where.tenantId);
          if (!l) return null;
          const ch = chapters.find((c) => c.id === l.chapterId);
          const subj = subjects.find((s) => s.id === ch.subjectId);
          return {
            ...l,
            video: videos.find((v) => v.lessonId === l.id) ?? null,
            studyMaterial: materials.find((m) => m.lessonId === l.id) ?? null,
            chapter: { ...ch, subject: subj },
          };
        }),
      },
      video: {
        create: jest.fn(async ({ data }: any) => {
          const v = { id: 'vid-db-1', ...data };
          videos.push(v);
          return v;
        }),
        updateMany: jest.fn(async ({ where, data }: any) => {
          let count = 0;
          for (const v of videos) {
            if (v.bunnyVideoId === where.bunnyVideoId) {
              Object.assign(v, data);
              count++;
            }
          }
          return { count };
        }),
      },
      studyMaterial: {
        create: jest.fn(async ({ data }: any) => {
          const m = { id: 'mat-db-1', ...data };
          materials.push(m);
          return m;
        }),
      },
      order: { create: jest.fn(async ({ data }: any) => ({ id: 'ord-1', ...data })) },
      payment: { create: jest.fn(async ({ data }: any) => ({ id: 'pay-1', ...data })) },
      enrollment: {
        findFirst: jest.fn(async ({ where }: any) => enrollments.find((e) => e.tenantId === where.tenantId && e.studentId === where.studentId && e.courseId === where.courseId) ?? null),
        create: jest.fn(async ({ data }: any) => {
          const e = { id: 'enr-1', ...data };
          enrollments.push(e);
          return e;
        }),
      },
      withTenantContext: jest.fn(async (_tid: string | null, fn: (tx: any) => Promise<any>) => fn(prismaMock)),
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    process.env.BUNNY_STREAM_API_KEY = secretBunnyKey;
    process.env.BUNNY_TOKEN_AUTH_KEY = 'test-signing-key';

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
        LoggerModule,
        PrismaModule,
        AuthModule,
        CoursesModule,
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
    delete process.env.BUNNY_STREAM_API_KEY;
    delete process.env.BUNNY_TOKEN_AUTH_KEY;
    await app.close();
  });

  it('builds Course -> Subject -> Chapter -> Video/PDF, verifies enrollment, issues signed URLs, and blocks cross-tenant access', async () => {
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'admin@naushad.local', password: pass, instituteSlug: 'naushad-chemistry' })
      .expect(200);
    const adminToken = adminLogin.body.accessToken;

    // 1. Create Course -> Subject -> Chapter -> Video Lesson & PDF Lesson
    const courseRes = await request(app.getHttpServer())
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Electrochemistry', slug: 'electrochemistry', priceInPaise: 199900, validityDays: 180 })
      .expect(201);

    const subjRes = await request(app.getHttpServer())
      .post(`/api/v1/courses/${courseRes.body.id}/subjects`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Physical Chemistry' })
      .expect(201);

    const chapRes = await request(app.getHttpServer())
      .post(`/api/v1/courses/subjects/${subjRes.body.id}/chapters`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Nernst Equation' })
      .expect(201);

    const vidRes = await request(app.getHttpServer())
      .post(`/api/v1/courses/chapters/${chapRes.body.id}/lessons/video`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Lecture 1: Cell EMF', isFreePreview: false, durationSeconds: 1500 })
      .expect(201);

    expect(vidRes.body.tusUpload.tusSignature).toBeDefined();
    expect(JSON.stringify(vidRes.body)).not.toContain(secretBunnyKey);

    await request(app.getHttpServer())
      .post(`/api/v1/courses/chapters/${chapRes.body.id}/lessons/material`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Nernst Notes PDF',
        materialType: MaterialType.PDF_NOTES,
        s3Key: 'tenants/naushad/nernst.pdf',
        isDownloadable: true,
      })
      .expect(201);

    // 2. Bunny webhook marks video READY
    await request(app.getHttpServer())
      .post('/api/v1/courses/webhooks/bunny')
      .send({ VideoGuid: vidRes.body.video.bunnyVideoId, Status: 3, Length: 1520 })
      .expect(200);

    // 3. Unenrolled Student A is blocked from playback (403)
    const stuALogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'studenta@naushad.local', password: pass, instituteSlug: 'naushad-chemistry' })
      .expect(200);
    const stuAToken = stuALogin.body.accessToken;

    await request(app.getHttpServer())
      .get(`/api/v1/courses/student/lessons/${vidRes.body.lesson.id}/playback`)
      .set('Authorization', `Bearer ${stuAToken}`)
      .expect(403);

    // 4. Student A enrolls -> receives signed Bunny Stream URL
    await request(app.getHttpServer())
      .post(`/api/v1/courses/student/${courseRes.body.id}/enroll`)
      .set('Authorization', `Bearer ${stuAToken}`)
      .expect(201);

    const playRes = await request(app.getHttpServer())
      .get(`/api/v1/courses/student/lessons/${vidRes.body.lesson.id}/playback`)
      .set('Authorization', `Bearer ${stuAToken}`)
      .expect(200);

    expect(playRes.body.video.status).toBe(VideoStatus.READY);
    expect(playRes.body.video.playbackUrl).toContain('playlist.m3u8?token=');
    expect(playRes.body.video.playbackUrl).toContain('&expires=');

    // 5. Cross-tenant Student B cannot access Institute A's lesson (404)
    const stuBLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'studentb@other.local', password: pass, instituteSlug: 'other-institute' })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/courses/student/lessons/${vidRes.body.lesson.id}/playback`)
      .set('Authorization', `Bearer ${stuBLogin.body.accessToken}`)
      .expect(404);
  });
});

