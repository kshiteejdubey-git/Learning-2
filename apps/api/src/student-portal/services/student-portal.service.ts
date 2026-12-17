import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AttemptStatus,
  DiscountType,
  EnrollmentStatus,
  MaterialType,
  OrderStatus,
  PaymentStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { AuthService, RequestMeta } from '../../auth/services/auth.service';
import { TenantResolverService } from '../../auth/services/tenant-resolver.service';
import { hashPassword } from '../../auth/utils/password.util';
import { PrismaService } from '../../prisma/prisma.service';
import {
  EnrollCourseDto,
  StudentRegisterDto,
  SubmitTestDto,
  UpdateLessonProgressDto,
  UpdateStudentProfileDto,
} from '../dto/student-portal.dto';

@Injectable()
export class StudentPortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantResolver: TenantResolverService,
    private readonly authService: AuthService,
  ) {}

  async getPublicCatalog(host?: string, slug?: string, search?: string, categorySlug?: string) {
    const tenant = await this.tenantResolver.resolveTenant({
      host,
      instituteSlug: slug,
      required: Boolean(slug),
    });

    if (!tenant) {
      // Fallback: pick first active institute for root localhost preview if no slug/domain given
      const first = await this.prisma.institute.findFirst({
        where: { deletedAt: null, status: { in: ['ACTIVE', 'TRIAL'] } },
        orderBy: { createdAt: 'asc' },
        select: { id: true, slug: true, name: true, status: true },
      });
      if (!first) {
        return { institute: null, categories: [], courses: [] };
      }
      return this.fetchCatalogForTenant(first.id, search, categorySlug);
    }

    return this.fetchCatalogForTenant(tenant.id, search, categorySlug);
  }

  private async fetchCatalogForTenant(tenantId: string, search?: string, categorySlug?: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const [institute, categories, courses] = await Promise.all([
        tx.institute.findUnique({
          where: { id: tenantId },
          select: {
            id: true,
            slug: true,
            name: true,
            planType: true,
            whiteLabelSetting: true,
          },
        }),
        tx.category.findMany({
          where: { tenantId, deletedAt: null },
          orderBy: { sortOrder: 'asc' },
        }),
        tx.course.findMany({
          where: {
            tenantId,
            deletedAt: null,
            isPublished: true,
            ...(categorySlug ? { category: { slug: categorySlug } } : {}),
            ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
          },
          include: {
            category: { select: { name: true, slug: true } },
            teacher: { include: { user: { select: { fullName: true } } } },
            _count: { select: { subjects: true, enrollments: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return { institute, categories, courses };
    });
  }

  async getPublicCourseDetails(courseSlug: string, host?: string, instituteSlug?: string) {
    const catalog = await this.getPublicCatalog(host, instituteSlug);
    if (!catalog.institute) throw new NotFoundException('Institute not found');
    const tenantId = catalog.institute.id;

    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({
        where: { tenantId, slug: courseSlug, deletedAt: null, isPublished: true },
        include: {
          category: { select: { name: true, slug: true } },
          teacher: { include: { user: { select: { fullName: true } } } },
          subjects: {
            where: { deletedAt: null },
            orderBy: { sortOrder: 'asc' },
            include: {
              chapters: {
                where: { deletedAt: null },
                orderBy: { sortOrder: 'asc' },
                include: {
                  lessons: {
                    where: { deletedAt: null },
                    orderBy: { sortOrder: 'asc' },
                    select: { id: true, title: true, type: true, isFreePreview: true, sortOrder: true },
                  },
                },
              },
            },
          },
        },
      });

      if (!course) throw new NotFoundException('Course not found');
      return { institute: catalog.institute, course };
    });
  }

  async registerStudent(dto: StudentRegisterDto, meta: RequestMeta) {
    const tenant = await this.tenantResolver.resolveTenant({
      host: meta.host,
      instituteSlug: dto.instituteSlug,
      required: true,
    });
    const tenantId = tenant!.id;

    await this.prisma.withTenantContext(tenantId, async (tx) => {
      const studentRole = await tx.role.findFirst({ where: { slug: 'student' } });
      if (!studentRole) throw new BadRequestException('Student role not configured');

      const email = dto.email.trim().toLowerCase();
      const existing = await tx.user.findFirst({ where: { tenantId, email, deletedAt: null } });
      if (existing) throw new BadRequestException('An account with this email already exists');

      const user = await tx.user.create({
        data: {
          tenantId,
          roleId: studentRole.id,
          fullName: dto.fullName,
          email,
          phone: dto.phone?.trim(),
          passwordHash: hashPassword(dto.password),
        },
      });

      await tx.student.create({
        data: {
          tenantId,
          userId: user.id,
          targetExam: dto.targetExam,
        },
      });
    });

    return this.authService.loginWithEmail(
      { email: dto.email, password: dto.password, instituteSlug: tenant!.slug },
      meta,
    );
  }

  private async resolveStudentProfile(tenantId: string, userId: string) {
    const student = await this.prisma.student.findFirst({
      where: { tenantId, userId, deletedAt: null },
      include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
    });
    if (!student) throw new ForbiddenException('Student profile not found for this institute');
    return student;
  }

  async enrollCourse(tenantId: string, userId: string, courseId: string, dto: EnrollCourseDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await tx.student.findFirst({ where: { tenantId, userId, deletedAt: null } });
      if (!student) throw new ForbiddenException('Student profile required to enroll');

      const course = await tx.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null, isPublished: true },
      });
      if (!course) throw new NotFoundException('Course not found');

      const existing = await tx.enrollment.findFirst({
        where: { tenantId, studentId: student.id, courseId, status: EnrollmentStatus.ACTIVE },
      });
      if (existing) return { alreadyEnrolled: true, enrollment: existing };

      const grossAmountPaise = course.discountPriceInPaise ?? course.priceInPaise;
      let discountPaise = 0;
      let couponId: string | undefined;

      if (dto.couponCode) {
        const coupon = await tx.coupon.findFirst({
          where: {
            tenantId,
            code: dto.couponCode.trim().toUpperCase(),
            isActive: true,
            deletedAt: null,
          },
        });
        if (!coupon) throw new BadRequestException('Invalid coupon code');
        discountPaise =
          coupon.discountType === DiscountType.PERCENTAGE
            ? Math.round((grossAmountPaise * coupon.discountValue) / 100)
            : coupon.discountValue;
        couponId = coupon.id;
        await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
      }

      const netAmountPaise = Math.max(0, grossAmountPaise - discountPaise);
      const orderNumber = `ORD-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;

      const order = await tx.order.create({
        data: {
          tenantId,
          studentId: student.id,
          courseId,
          couponId,
          orderNumber,
          grossAmountPaise,
          discountPaise,
          netAmountPaise,
          status: OrderStatus.PAID,
        },
      });

      await tx.payment.create({
        data: {
          tenantId,
          orderId: order.id,
          amountPaise: netAmountPaise,
          status: PaymentStatus.CAPTURED,
          method: netAmountPaise === 0 ? 'FREE' : 'RAZORPAY',
          razorpayPaymentId: dto.paymentReference,
          paidAt: new Date(),
        },
      });

      const expiresAt = new Date(Date.now() + course.validityDays * 24 * 60 * 60 * 1000);
      const enrollment = await tx.enrollment.create({
        data: {
          tenantId,
          studentId: student.id,
          courseId,
          orderId: order.id,
          status: EnrollmentStatus.ACTIVE,
          expiresAt,
        },
      });

      return { alreadyEnrolled: false, order, enrollment };
    });
  }

  async getMyLearning(tenantId: string, userId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await this.resolveStudentProfile(tenantId, userId);

      const [enrollments, progresses, notifications, liveClasses] = await Promise.all([
        tx.enrollment.findMany({
          where: { tenantId, studentId: student.id, status: EnrollmentStatus.ACTIVE },
          include: {
            course: {
              include: {
                subjects: {
                  where: { deletedAt: null },
                  include: {
                    chapters: {
                      where: { deletedAt: null },
                      include: {
                        lessons: { where: { deletedAt: null }, select: { id: true, title: true, type: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
        tx.lessonProgress.findMany({
          where: { tenantId, studentId: student.id, completed: true },
          select: { lessonId: true },
        }),
        tx.notification.findMany({
          where: { tenantId, userId },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        tx.liveClass.findMany({
          where: { tenantId, deletedAt: null, status: { in: ['SCHEDULED', 'LIVE'] } },
          include: { course: { select: { title: true } } },
          orderBy: { scheduledAt: 'asc' },
          take: 5,
        }),
      ]);

      const completedSet = new Set(progresses.map((p) => p.lessonId));

      const coursesWithProgress = enrollments.map((e) => {
        const allLessons = e.course.subjects.flatMap((s) =>
          s.chapters.flatMap((c) => c.lessons),
        );
        const completedCount = allLessons.filter((l) => completedSet.has(l.id)).length;
        const progressPct = allLessons.length > 0 ? Math.round((completedCount / allLessons.length) * 100) : 0;

        return {
          enrollmentId: e.id,
          expiresAt: e.expiresAt,
          courseId: e.course.id,
          title: e.course.title,
          slug: e.course.slug,
          totalLessons: allLessons.length,
          completedLessons: completedCount,
          progressPct,
          firstLessonId: allLessons[0]?.id ?? null,
        };
      });

      return {
        student,
        courses: coursesWithProgress,
        notifications,
        liveClasses,
      };
    });
  }

  async watchLesson(tenantId: string, userId: string, lessonId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await this.resolveStudentProfile(tenantId, userId);

      const lesson = await tx.lesson.findFirst({
        where: { id: lessonId, tenantId, deletedAt: null },
        include: {
          video: true,
          chapter: {
            include: {
              lessons: {
                where: { deletedAt: null },
                orderBy: { sortOrder: 'asc' },
                select: { id: true, title: true, type: true },
              },
              subject: {
                select: { courseId: true, course: { select: { id: true, title: true, slug: true } } },
              },
            },
          },
        },
      });

      if (!lesson) throw new NotFoundException('Lesson not found');

      if (!lesson.isFreePreview) {
        const enrolled = await tx.enrollment.findFirst({
          where: {
            tenantId,
            studentId: student.id,
            courseId: lesson.chapter.subject.courseId,
            status: EnrollmentStatus.ACTIVE,
          },
        });
        if (!enrolled) {
          throw new ForbiddenException('Please enroll in this course to watch this lecture');
        }
      }

      const progress = await tx.lessonProgress.findUnique({
        where: { tenantId_studentId_lessonId: { tenantId, studentId: student.id, lessonId } },
      });

      return { lesson, progress };
    });
  }

  async updateLessonProgress(
    tenantId: string,
    userId: string,
    lessonId: string,
    dto: UpdateLessonProgressDto,
  ) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await this.resolveStudentProfile(tenantId, userId);
      return tx.lessonProgress.upsert({
        where: { tenantId_studentId_lessonId: { tenantId, studentId: student.id, lessonId } },
        update: { watchedSeconds: dto.watchedSeconds, completed: dto.completed },
        create: {
          tenantId,
          studentId: student.id,
          lessonId,
          watchedSeconds: dto.watchedSeconds,
          completed: dto.completed,
        },
      });
    });
  }

  async getLiveClasses(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.liveClass.findMany({
        where: { tenantId, deletedAt: null },
        include: { course: { select: { title: true } } },
        orderBy: { scheduledAt: 'asc' },
      }),
    );
  }

  async listTests(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.test.findMany({
        where: { tenantId, deletedAt: null, isPublished: true },
        include: {
          course: { select: { title: true } },
          _count: { select: { questions: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async getTestDetails(tenantId: string, testId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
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
      return test;
    });
  }

  async startTestAttempt(tenantId: string, userId: string, testId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await this.resolveStudentProfile(tenantId, userId);
      const test = await tx.test.findFirst({
        where: { id: testId, tenantId, deletedAt: null, isPublished: true },
      });
      if (!test) throw new NotFoundException('Test not found');

      return tx.testAttempt.create({
        data: {
          tenantId,
          testId,
          studentId: student.id,
          status: AttemptStatus.IN_PROGRESS,
        },
      });
    });
  }

  async submitTestAttempt(tenantId: string, userId: string, testId: string, dto: SubmitTestDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await this.resolveStudentProfile(tenantId, userId);
      const test = await tx.test.findFirst({
        where: { id: testId, tenantId, deletedAt: null },
        include: {
          questions: {
            include: {
              question: { include: { options: true } },
            },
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

        const selectedOptId = dto.answers[q.id];
        if (!selectedOptId) {
          unansweredCount++;
          continue;
        }
        const matched = q.options.find((o) => o.id === selectedOptId);
        if (matched?.isCorrect) {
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
          answersJson: dto.answers,
        },
      });

      return tx.result.create({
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
    });
  }

  async getTestResults(tenantId: string, userId: string, testId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await this.resolveStudentProfile(tenantId, userId);
      return tx.result.findMany({
        where: { tenantId, studentId: student.id, testId },
        include: { test: { select: { title: true, totalMarks: true } } },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  async getStudyMaterials(tenantId: string, type?: MaterialType) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.studyMaterial.findMany({
        where: { tenantId, deletedAt: null, ...(type ? { materialType: type } : {}) },
        select: {
          id: true,
          courseId: true,
          lessonId: true,
          title: true,
          materialType: true,
          fileSizeBytes: true,
          isDownloadable: true,
          watermarkEnabled: true,
          createdAt: true,
          course: { select: { title: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async getProtectedStudyMaterialStream(tenantId: string, userId: string, materialId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const [student, material] = await Promise.all([
        this.resolveStudentProfile(tenantId, userId),
        tx.studyMaterial.findFirst({
          where: { id: materialId, tenantId, deletedAt: null },
          include: { course: { select: { title: true } } },
        }),
      ]);

      if (!material) {
        throw new NotFoundException('Study material not found');
      }

      const buffer = await this.loadMaterialPdfBuffer(
        tenantId,
        material.s3Key,
        material.title,
        material.course?.title ?? 'General',
        student.user.fullName,
      );

      return {
        buffer,
        title: material.title,
        watermarkEnabled: material.watermarkEnabled,
        isDownloadable: material.isDownloadable,
      };
    });
  }

  private async loadMaterialPdfBuffer(
    tenantId: string,
    s3Key: string,
    title: string,
    courseTitle: string,
    studentName: string,
  ): Promise<Buffer> {
    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    const candidatePaths = [
      path.resolve(uploadsRoot, s3Key),
      path.resolve(uploadsRoot, 'materials', tenantId, path.basename(s3Key)),
    ];

    for (const candidate of candidatePaths) {
      if (candidate.startsWith(uploadsRoot + path.sep) && fs.existsSync(candidate)) {
        return fs.promises.readFile(candidate);
      }
    }

    if (s3Key.startsWith('http://') || s3Key.startsWith('https://')) {
      const upstream = await fetch(s3Key);
      if (upstream.ok) {
        const arrayBuf = await upstream.arrayBuffer();
        return Buffer.from(arrayBuf);
      }
    }

    return buildProtectedPreviewPdf(title, courseTitle, studentName);
  }

  async getPaymentHistory(tenantId: string, userId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await this.resolveStudentProfile(tenantId, userId);
      return tx.order.findMany({
        where: { tenantId, studentId: student.id },
        include: {
          course: { select: { title: true, slug: true } },
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  async getProfile(tenantId: string, userId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const [student, notifications] = await Promise.all([
        this.resolveStudentProfile(tenantId, userId),
        tx.notification.findMany({
          where: { tenantId, userId },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
      ]);
      return { student, notifications };
    });
  }

  async updateProfile(tenantId: string, userId: string, dto: UpdateStudentProfileDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await this.resolveStudentProfile(tenantId, userId);
      if (dto.fullName) {
        await tx.user.update({ where: { id: userId }, data: { fullName: dto.fullName } });
      }
      return tx.student.update({
        where: { id: student.id },
        data: { batchName: dto.batchName, targetExam: dto.targetExam },
        include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
      });
    });
  }
}

function escapePdfText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function buildProtectedPreviewPdf(title: string, courseTitle: string, studentName: string): Buffer {
  const safeTitle = escapePdfText(title);
  const safeCourse = escapePdfText(courseTitle);
  const safeStudent = escapePdfText(studentName);
  const streamContent = [
    'BT',
    '/F1 20 Tf',
    '54 740 Td',
    `(${safeTitle}) Tj`,
    '/F1 12 Tf',
    '0 -28 Td',
    `(Course: ${safeCourse}) Tj`,
    '0 -24 Td',
    `(Licensed for in-app viewing only: ${safeStudent}) Tj`,
    '0 -32 Td',
    '(This protected study material cannot be downloaded, printed, or) Tj',
    '0 -18 Td',
    '(redistributed outside the learning portal.) Tj',
    '0 -36 Td',
    '(Upload a PDF file to uploads/materials/<tenantId>/ or configure) Tj',
    '0 -18 Td',
    '(an S3/HTTP source URL to render full multi-page lecture notes.) Tj',
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  const header = '%PDF-1.4\n';
  let body = '';
  const offsets: number[] = [0];
  let cursor = Buffer.byteLength(header, 'utf8');

  for (const obj of objects) {
    offsets.push(cursor);
    body += obj;
    cursor += Buffer.byteLength(obj, 'utf8');
  }

  const xrefStart = cursor;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(header + body + xref + trailer, 'utf8');
}

