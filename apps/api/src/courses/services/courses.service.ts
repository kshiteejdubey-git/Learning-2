import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  LessonType,
  MaterialType,
  OrderStatus,
  PaymentStatus,
  VideoStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  BunnyWebhookDto,
  CreateManagedChapterDto,
  CreateManagedCourseDto,
  CreateManagedSubjectDto,
  CreateResourceLessonDto,
  CreateVideoLessonDto,
  UpdateCoursePricingDto,
} from '../dto/courses.dto';
import { BunnyStreamService } from './bunny-stream.service';

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bunnyStream: BunnyStreamService,
  ) {}

  async createCourse(tenantId: string, dto: CreateManagedCourseDto) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.course.create({
        data: {
          tenantId,
          title: dto.title,
          slug: dto.slug.toLowerCase(),
          description: dto.description,
          categoryId: dto.categoryId,
          priceInPaise: dto.priceInPaise,
          discountPriceInPaise: dto.discountPriceInPaise,
          validityDays: dto.validityDays ?? 365,
          isPublished: dto.isPublished ?? true,
        },
      }),
    );
  }

  async updateCoursePricing(tenantId: string, courseId: string, dto: UpdateCoursePricingDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Course not found');
      return tx.course.update({ where: { id: courseId }, data: dto });
    });
  }

  async createSubject(tenantId: string, courseId: string, dto: CreateManagedSubjectDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null },
      });
      if (!course) throw new NotFoundException('Course not found');
      return tx.subject.create({
        data: { tenantId, courseId, title: dto.title, sortOrder: dto.sortOrder ?? 0 },
      });
    });
  }

  async createChapter(tenantId: string, subjectId: string, dto: CreateManagedChapterDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const subject = await tx.subject.findFirst({
        where: { id: subjectId, tenantId, deletedAt: null },
      });
      if (!subject) throw new NotFoundException('Subject not found');
      return tx.chapter.create({
        data: { tenantId, subjectId, title: dto.title, sortOrder: dto.sortOrder ?? 0 },
      });
    });
  }

  async createVideoLesson(tenantId: string, chapterId: string, dto: CreateVideoLessonDto) {
    const uploadSlot = await this.bunnyStream.createVideoUploadSlot(dto.title);

    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const chapter = await tx.chapter.findFirst({
        where: { id: chapterId, tenantId, deletedAt: null },
      });
      if (!chapter) throw new NotFoundException('Chapter not found');

      const lesson = await tx.lesson.create({
        data: {
          tenantId,
          chapterId,
          title: dto.title,
          type: LessonType.VIDEO,
          isFreePreview: Boolean(dto.isFreePreview),
          sortOrder: dto.sortOrder ?? 0,
        },
      });

      const video = await tx.video.create({
        data: {
          tenantId,
          lessonId: lesson.id,
          bunnyVideoId: uploadSlot.bunnyVideoId,
          bunnyLibraryId: uploadSlot.bunnyLibraryId,
          durationSeconds: dto.durationSeconds ?? 0,
          status: VideoStatus.UPLOADING,
        },
      });

      return {
        lesson,
        video,
        tusUpload: {
          uploadEndpoint: uploadSlot.uploadEndpoint,
          bunnyVideoId: uploadSlot.bunnyVideoId,
          bunnyLibraryId: uploadSlot.bunnyLibraryId,
          expirationTime: uploadSlot.expirationTime,
          tusSignature: uploadSlot.tusSignature,
        },
      };
    });
  }

  async createResourceLesson(tenantId: string, chapterId: string, dto: CreateResourceLessonDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const chapter = await tx.chapter.findFirst({
        where: { id: chapterId, tenantId, deletedAt: null },
        include: { subject: { select: { courseId: true } } },
      });
      if (!chapter) throw new NotFoundException('Chapter not found');

      const lessonType = dto.materialType === MaterialType.EBOOK ? LessonType.EBOOK : LessonType.PDF;

      const lesson = await tx.lesson.create({
        data: {
          tenantId,
          chapterId,
          title: dto.title,
          type: lessonType,
          isFreePreview: Boolean(dto.isFreePreview),
        },
      });

      const material = await tx.studyMaterial.create({
        data: {
          tenantId,
          courseId: chapter.subject.courseId,
          lessonId: lesson.id,
          title: dto.title,
          materialType: dto.materialType,
          s3Key: dto.s3Key,
          fileSizeBytes: dto.fileSizeBytes ?? 0,
          isDownloadable: Boolean(dto.isDownloadable),
          watermarkEnabled: dto.watermarkEnabled ?? true,
        },
      });

      return { lesson, material };
    });
  }

  async getCourseHierarchy(tenantId: string, courseId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null },
        include: {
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
                    include: {
                      video: {
                        select: { id: true, bunnyVideoId: true, durationSeconds: true, status: true },
                      },
                      studyMaterial: {
                        select: { id: true, title: true, materialType: true, isDownloadable: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
      if (!course) throw new NotFoundException('Course not found');
      return course;
    });
  }

  // ---------------- STUDENT APIS ----------------

  async listStudentCourses(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.course.findMany({
        where: { tenantId, deletedAt: null, isPublished: true },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async enrollStudentInCourse(tenantId: string, userId: string, courseId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await tx.student.findFirst({ where: { tenantId, userId, deletedAt: null } });
      if (!student) throw new ForbiddenException('Student profile required');

      const course = await tx.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null, isPublished: true },
      });
      if (!course) throw new NotFoundException('Course not found');

      const existing = await tx.enrollment.findFirst({
        where: { tenantId, studentId: student.id, courseId, status: EnrollmentStatus.ACTIVE },
      });
      if (existing) return { alreadyEnrolled: true, enrollment: existing };

      const netAmountPaise = course.discountPriceInPaise ?? course.priceInPaise;
      const orderNumber = `ORD-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;

      const order = await tx.order.create({
        data: {
          tenantId,
          studentId: student.id,
          courseId,
          orderNumber,
          grossAmountPaise: course.priceInPaise,
          discountPaise: Math.max(0, course.priceInPaise - netAmountPaise),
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

      return { alreadyEnrolled: false, enrollment, order };
    });
  }

  async getSignedLessonPlayback(tenantId: string, userId: string, lessonId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const lesson = await tx.lesson.findFirst({
        where: { id: lessonId, tenantId, deletedAt: null },
        include: {
          video: true,
          studyMaterial: true,
          chapter: { include: { subject: { select: { courseId: true } } } },
        },
      });

      if (!lesson) throw new NotFoundException('Lesson not found');

      if (!lesson.isFreePreview) {
        const student = await tx.student.findFirst({
          where: { tenantId, userId, deletedAt: null },
        });
        if (!student) throw new ForbiddenException('Student profile required');

        const enrollment = await tx.enrollment.findFirst({
          where: {
            tenantId,
            studentId: student.id,
            courseId: lesson.chapter.subject.courseId,
            status: EnrollmentStatus.ACTIVE,
          },
        });

        if (!enrollment) {
          throw new ForbiddenException('Enrollment required to access this lesson');
        }

        if (enrollment.expiresAt && enrollment.expiresAt < new Date()) {
          throw new ForbiddenException('Course enrollment validity has expired');
        }
      }

      const signedVideo = lesson.video
        ? this.bunnyStream.signPlaybackUrl(lesson.video.bunnyVideoId)
        : null;

      return {
        lessonId: lesson.id,
        title: lesson.title,
        type: lesson.type,
        video: lesson.video
          ? {
              bunnyVideoId: lesson.video.bunnyVideoId,
              durationSeconds: lesson.video.durationSeconds,
              status: lesson.video.status,
              playbackUrl: signedVideo?.playbackUrl,
              expiresAt: signedVideo?.expiresAt,
            }
          : null,
        material: lesson.studyMaterial
          ? {
              id: lesson.studyMaterial.id,
              title: lesson.studyMaterial.title,
              materialType: lesson.studyMaterial.materialType,
              isDownloadable: lesson.studyMaterial.isDownloadable,
              watermarkEnabled: lesson.studyMaterial.watermarkEnabled,
            }
          : null,
      };
    });
  }

  async handleBunnyWebhook(dto: BunnyWebhookDto) {
    const status =
      dto.Status === 3 || dto.Status === 4
        ? VideoStatus.READY
        : dto.Status === 5
          ? VideoStatus.FAILED
          : VideoStatus.PROCESSING;

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const result = await tx.video.updateMany({
          where: { bunnyVideoId: dto.VideoGuid },
          data: {
            status,
            ...(dto.Length !== undefined ? { durationSeconds: dto.Length } : {}),
          },
        });
        return { updated: result.count, status };
      },
      { bypassRls: true },
    );
  }
}

