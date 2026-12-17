import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  AttemptStatus,
  EnrollmentStatus,
  LessonType,
  LiveClassStatus,
  NotificationChannel,
  VideoStatus,
} from '@prisma/client';
import { BunnyStreamService } from '../../courses/services/bunny-stream.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AttachLiveRecordingDto,
  AttachQuestionsToTestDto,
  CreateExamQuestionDto,
  CreateTestSeriesDto,
  ScheduleLiveSessionDto,
  SubmitExamAttemptDto,
} from '../dto/exams-live.dto';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

@Injectable()
export class ExamsLiveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bunnyStream: BunnyStreamService,
  ) {}

  // ============================================================================
  // TEST SERIES: ADMIN & TEACHER APIS
  // ============================================================================

  async createTestSeries(tenantId: string, dto: CreateTestSeriesDto) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.test.create({
        data: {
          tenantId,
          courseId: dto.courseId,
          title: dto.title,
          description: dto.description,
          durationMinutes: dto.durationMinutes,
          totalMarks: dto.totalMarks,
          negativeMarking: dto.negativeMarking ?? 0,
          randomizeQuestions: Boolean(dto.randomizeQuestions),
          scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
          isPublished: true,
        },
      }),
    );
  }

  async createQuestion(tenantId: string, dto: CreateExamQuestionDto) {
    const correctCount = dto.options.filter((o) => o.isCorrect).length;
    if (correctCount === 0) {
      throw new BadRequestException('At least one option must be marked correct');
    }

    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.question.create({
        data: {
          tenantId,
          subjectId: dto.subjectId,
          questionType: dto.questionType,
          difficulty: dto.difficulty,
          promptText: dto.promptText,
          promptLatex: dto.promptLatex,
          explanationText: dto.explanationText,
          marks: dto.marks ?? 4,
          negativeMarks: dto.negativeMarks ?? 1,
          options: {
            create: dto.options.map((o, i) => ({
              tenantId,
              label: o.label,
              optionText: o.optionText,
              optionLatex: o.optionLatex,
              isCorrect: o.isCorrect,
              sortOrder: i + 1,
            })),
          },
        },
        include: { options: { orderBy: { sortOrder: 'asc' } } },
      }),
    );
  }

  async attachQuestionsToTest(tenantId: string, testId: string, dto: AttachQuestionsToTestDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const test = await tx.test.findFirst({ where: { id: testId, tenantId, deletedAt: null } });
      if (!test) throw new NotFoundException('Test not found');

      let attached = 0;
      for (let i = 0; i < dto.questionIds.length; i++) {
        const questionId = dto.questionIds[i];
        await tx.testQuestion.upsert({
          where: { tenantId_testId_questionId: { tenantId, testId, questionId } },
          update: { sortOrder: i + 1 },
          create: { tenantId, testId, questionId, sortOrder: i + 1 },
        });
        attached++;
      }
      return { attached };
    });
  }

  // ============================================================================
  // TEST SERIES: STUDENT ATTEMPT, RANDOMIZATION, AUTO-EVALUATION & RANKING
  // ============================================================================

  async startStudentAttempt(tenantId: string, userId: string, testId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await tx.student.findFirst({ where: { tenantId, userId, deletedAt: null } });
      if (!student) throw new ForbiddenException('Student profile required');

      const test = await tx.test.findFirst({
        where: { id: testId, tenantId, deletedAt: null, isPublished: true },
        include: {
          questions: {
            orderBy: { sortOrder: 'asc' },
            include: {
              question: {
                select: {
                  id: true,
                  questionType: true,
                  difficulty: true,
                  promptText: true,
                  promptLatex: true,
                  marks: true,
                  negativeMarks: true,
                  options: {
                    orderBy: { sortOrder: 'asc' },
                    select: { id: true, label: true, optionText: true, optionLatex: true },
                  },
                },
              },
            },
          },
        },
      });

      if (!test) throw new NotFoundException('Test not found');

      if (test.scheduledAt && test.scheduledAt > new Date()) {
        throw new ForbiddenException(`Test is scheduled to start at ${test.scheduledAt.toISOString()}`);
      }

      const attempt = await tx.testAttempt.create({
        data: {
          tenantId,
          testId,
          studentId: student.id,
          status: AttemptStatus.IN_PROGRESS,
        },
      });

      const rawQuestions = test.questions.map((tq) => tq.question);
      const deliveredQuestions = test.randomizeQuestions
        ? shuffleArray(rawQuestions).map((q) => ({ ...q, options: shuffleArray(q.options) }))
        : rawQuestions;

      return {
        attempt,
        test: {
          id: test.id,
          title: test.title,
          durationMinutes: test.durationMinutes,
          totalMarks: test.totalMarks,
          negativeMarking: test.negativeMarking,
          randomizeQuestions: test.randomizeQuestions,
        },
        questions: deliveredQuestions,
      };
    });
  }

  async submitStudentAttempt(
    tenantId: string,
    userId: string,
    testId: string,
    dto: SubmitExamAttemptDto,
  ) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await tx.student.findFirst({ where: { tenantId, userId, deletedAt: null } });
      if (!student) throw new ForbiddenException('Student profile required');

      const test = await tx.test.findFirst({
        where: { id: testId, tenantId, deletedAt: null },
        include: {
          questions: {
            include: { question: { include: { options: true } } },
          },
        },
      });
      if (!test) throw new NotFoundException('Test not found');

      let attempt = await tx.testAttempt.findFirst({
        where: { tenantId, testId, studentId: student.id, status: AttemptStatus.IN_PROGRESS },
        orderBy: { createdAt: 'desc' },
      });

      if (!attempt) {
        attempt = await tx.testAttempt.create({
          data: { tenantId, testId, studentId: student.id, status: AttemptStatus.IN_PROGRESS },
        });
      }

      let score = 0;
      let maxScore = 0;
      let correctCount = 0;
      let incorrectCount = 0;
      let unansweredCount = 0;

      for (const tq of test.questions) {
        const q = tq.question;
        const marks = Number(tq.marksOverride ?? q.marks);
        const neg = Number(q.negativeMarks ?? test.negativeMarking);
        maxScore += marks;

        const selectedIds = dto.answers[q.id] ?? [];
        if (selectedIds.length === 0) {
          unansweredCount++;
          continue;
        }

        const correctIds = new Set(q.options.filter((o) => o.isCorrect).map((o) => o.id));
        const selectedSet = new Set(selectedIds);

        const isExactMatch =
          selectedSet.size === correctIds.size &&
          [...selectedSet].every((id) => correctIds.has(id));

        if (isExactMatch) {
          score += marks;
          correctCount++;
        } else {
          score -= neg;
          incorrectCount++;
        }
      }

      await tx.testAttempt.update({
        where: { id: attempt.id },
        data: {
          status: AttemptStatus.EVALUATED,
          submittedAt: new Date(),
          answersJson: { answers: dto.answers, autoSubmitted: Boolean(dto.autoSubmitted) },
        },
      });

      const createdResult = await tx.result.create({
        data: {
          tenantId,
          attemptId: attempt.id,
          testId,
          studentId: student.id,
          score,
          maxScore,
          correctCount,
          incorrectCount,
          unansweredCount,
          publishedAt: new Date(),
        },
      });

      // Recalculate ranks & percentiles for this test within the tenant
      const allResults = await tx.result.findMany({
        where: { tenantId, testId },
        orderBy: [{ score: 'desc' }, { createdAt: 'asc' }],
      });

      const totalCount = allResults.length;
      for (let i = 0; i < totalCount; i++) {
        const r = allResults[i];
        const rank = i + 1;
        const percentile =
          totalCount === 1
            ? 100
            : Number((((totalCount - rank) / (totalCount - 1)) * 100).toFixed(2));
        await tx.result.update({
          where: { id: r.id },
          data: { rank, percentile },
        });
        if (r.id === createdResult.id) {
          createdResult.rank = rank;
          createdResult.percentile = percentile as unknown as typeof createdResult.percentile;
        }
      }

      return createdResult;
    });
  }

  async getTestAnalyticsAndLeaderboard(tenantId: string, testId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const results = await tx.result.findMany({
        where: { tenantId, testId },
        include: {
          student: { include: { user: { select: { fullName: true } } } },
        },
        orderBy: [{ rank: 'asc' }, { score: 'desc' }],
      });

      const scores = results.map((r) => Number(r.score));
      const averageScore =
        scores.length > 0
          ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
          : 0;
      const highestScore = scores.length > 0 ? Math.max(...scores) : 0;

      return {
        totalAttempts: results.length,
        averageScore,
        highestScore,
        leaderboard: results,
      };
    });
  }

  // ============================================================================
  // LIVE CLASSES: SCHEDULE, ENROLLMENT CHECK, NOTIFICATIONS, ATTENDANCE, RECORDING
  // ============================================================================

  async scheduleLiveClass(tenantId: string, dto: ScheduleLiveSessionDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({
        where: { id: dto.courseId, tenantId, deletedAt: null },
      });
      if (!course) throw new NotFoundException('Course not found');

      const liveClass = await tx.liveClass.create({
        data: {
          tenantId,
          courseId: dto.courseId,
          teacherId: dto.teacherId,
          title: dto.title,
          provider: dto.provider,
          joinUrl: dto.joinUrl ?? `https://meet.lmsplatform.local/${tenantId.slice(0, 8)}/${Date.now()}`,
          scheduledAt: new Date(dto.scheduledAt),
          durationMinutes: dto.durationMinutes ?? 60,
          status: LiveClassStatus.SCHEDULED,
        },
      });

      // Notify enrolled students in this course
      const enrollments = await tx.enrollment.findMany({
        where: { tenantId, courseId: dto.courseId, status: EnrollmentStatus.ACTIVE },
        include: { student: { select: { userId: true } } },
      });

      if (enrollments.length > 0) {
        await tx.notification.createMany({
          data: enrollments.map((e) => ({
            tenantId,
            userId: e.student.userId,
            title: `Live Class Scheduled: ${dto.title}`,
            body: `Scheduled for ${new Date(dto.scheduledAt).toLocaleString('en-IN')}.`,
            channel: NotificationChannel.IN_APP,
          })),
        });
      }

      return { liveClass, notifiedStudents: enrollments.length };
    });
  }

  async attachRecording(tenantId: string, liveClassId: string, dto: AttachLiveRecordingDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.liveClass.findFirst({
        where: { id: liveClassId, tenantId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Live class not found');

      return tx.liveClass.update({
        where: { id: liveClassId },
        data: {
          recordingVideoId: dto.recordingVideoId,
          status: dto.status ?? LiveClassStatus.ENDED,
        },
      });
    });
  }

  async uploadRecordingFile(
    tenantId: string,
    liveClassId: string,
    fileBuffer?: Buffer,
    durationSeconds = 0,
  ) {
    const existing = await this.prisma.withTenantContext(tenantId, (tx) =>
      tx.liveClass.findFirst({ where: { id: liveClassId, tenantId, deletedAt: null } }),
    );
    if (!existing) throw new NotFoundException('Live class not found');

    const slot = await this.bunnyStream.createVideoUploadSlot(`${existing.title} - Recording`);
    const bunnyApiKey = process.env.BUNNY_STREAM_API_KEY ?? '';

    if (fileBuffer && bunnyApiKey && slot.bunnyLibraryId !== 'default-library') {
      await fetch(
        `https://video.bunnycdn.com/library/${slot.bunnyLibraryId}/videos/${slot.bunnyVideoId}`,
        {
          method: 'PUT',
          headers: {
            AccessKey: bunnyApiKey,
            'Content-Type': 'application/octet-stream',
          },
          body: new Uint8Array(fileBuffer),
        },
      );
    } else if (fileBuffer) {
      const dir = path.join(process.cwd(), 'uploads', 'recordings', tenantId);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${slot.bunnyVideoId}.webm`), fileBuffer);
    }

    const playbackUrl = this.resolveRecordingPlaybackUrl(tenantId, slot.bunnyVideoId).playbackUrl;

    return this.prisma.withTenantContext(tenantId, async (tx) => {
      // Ensure a Subject & Chapter exist under the course so the recording appears in Video Lectures
      let subject = await tx.subject.findFirst({
        where: { tenantId, courseId: existing.courseId, deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      });
      if (!subject) {
        subject = await tx.subject.create({
          data: { tenantId, courseId: existing.courseId, title: 'Live Class Recordings', sortOrder: 99 },
        });
      }

      let chapter = await tx.chapter.findFirst({
        where: { tenantId, subjectId: subject.id, deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      });
      if (!chapter) {
        chapter = await tx.chapter.create({
          data: { tenantId, subjectId: subject.id, title: 'Recorded Sessions', sortOrder: 1 },
        });
      }

      const lesson = await tx.lesson.create({
        data: {
          tenantId,
          chapterId: chapter.id,
          title: `${existing.title} (Recorded)`,
          type: LessonType.VIDEO,
        },
      });

      const video = await tx.video.create({
        data: {
          tenantId,
          lessonId: lesson.id,
          bunnyVideoId: slot.bunnyVideoId,
          bunnyLibraryId: slot.bunnyLibraryId,
          durationSeconds,
          status: VideoStatus.READY,
          playbackUrl,
        },
      });

      const updatedLiveClass = await tx.liveClass.update({
        where: { id: liveClassId },
        data: {
          recordingVideoId: slot.bunnyVideoId,
          lessonId: lesson.id,
          status: LiveClassStatus.ENDED,
        },
      });

      return { liveClass: updatedLiveClass, lesson, video };
    });
  }

  private resolveRecordingPlaybackUrl(tenantId: string, recordingVideoId: string) {
    const localFile = path.join(
      process.cwd(),
      'uploads',
      'recordings',
      tenantId,
      `${recordingVideoId}.webm`,
    );
    if (!process.env.BUNNY_STREAM_API_KEY && fs.existsSync(localFile)) {
      const port = process.env.API_PORT ?? '4000';
      const prefix = process.env.API_PREFIX ?? 'api/v1';
      return {
        playbackUrl: `http://localhost:${port}/${prefix}/exams-live/recordings/${tenantId}/${recordingVideoId}.webm`,
      };
    }
    return this.bunnyStream.signPlaybackUrl(recordingVideoId);
  }

  async joinLiveClassAsStudent(tenantId: string, userId: string, liveClassId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await tx.student.findFirst({ where: { tenantId, userId, deletedAt: null } });
      if (!student) throw new ForbiddenException('Student profile required');

      const liveClass = await tx.liveClass.findFirst({
        where: { id: liveClassId, tenantId, deletedAt: null },
      });
      if (!liveClass) throw new NotFoundException('Live class not found');

      const enrolled = await tx.enrollment.findFirst({
        where: {
          tenantId,
          studentId: student.id,
          courseId: liveClass.courseId,
          status: EnrollmentStatus.ACTIVE,
        },
      });
      if (!enrolled) {
        throw new ForbiddenException('Course enrollment is required to join this live class');
      }

      const attendance = await tx.liveAttendance.upsert({
        where: { tenantId_liveClassId_studentId: { tenantId, liveClassId, studentId: student.id } },
        update: { joinedAt: new Date() },
        create: { tenantId, liveClassId, studentId: student.id },
      });

      const signedRecording = liveClass.recordingVideoId
        ? this.resolveRecordingPlaybackUrl(tenantId, liveClass.recordingVideoId)
        : null;

      return {
        liveClassId: liveClass.id,
        title: liveClass.title,
        provider: liveClass.provider,
        status: liveClass.status,
        joinUrl: liveClass.joinUrl,
        recordingUrl: signedRecording?.playbackUrl ?? null,
        attendance,
      };
    });
  }

  async getLiveClassAttendance(tenantId: string, liveClassId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.liveAttendance.findMany({
        where: { tenantId, liveClassId },
        include: { student: { include: { user: { select: { fullName: true, email: true } } } } },
        orderBy: { joinedAt: 'desc' },
      }),
    );
  }
}

