import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  LessonType,
  MaterialType,
  NotificationChannel,
  PaymentStatus,
  VideoStatus,
} from '@prisma/client';
import { hashPassword } from '../../auth/utils/password.util';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateCategoryDto,
  CreateChapterDto,
  CreateCouponDto,
  CreateCourseDto,
  CreateLiveClassDto,
  CreateQuestionDto,
  CreateStudentDto,
  CreateStudyMaterialDto,
  CreateSubjectDto,
  CreateTeacherDto,
  CreateTestDto,
  CreateVideoLectureDto,
  ImportStudentsCsvDto,
  SendInstituteNotificationDto,
  UpdateInstituteBrandingDto,
  UpdateStudentDto,
} from '../dto/institute-admin.dto';

@Injectable()
export class InstituteAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const [
        institute,
        studentsCount,
        teachersCount,
        coursesCount,
        enrollmentsCount,
        upcomingLiveCount,
        testsCount,
        revenueAgg,
      ] = await Promise.all([
        tx.institute.findUnique({
          where: { id: tenantId },
          select: { id: true, name: true, slug: true, planType: true, status: true, whiteLabelSetting: true },
        }),
        tx.student.count({ where: { tenantId, deletedAt: null } }),
        tx.teacher.count({ where: { tenantId, deletedAt: null } }),
        tx.course.count({ where: { tenantId, deletedAt: null } }),
        tx.enrollment.count({ where: { tenantId, status: 'ACTIVE' } }),
        tx.liveClass.count({ where: { tenantId, deletedAt: null, status: 'SCHEDULED' } }),
        tx.test.count({ where: { tenantId, deletedAt: null } }),
        tx.payment.aggregate({
          where: { tenantId, status: PaymentStatus.CAPTURED },
          _sum: { amountPaise: true },
        }),
      ]);

      return {
        institute,
        metrics: {
          studentsCount,
          teachersCount,
          coursesCount,
          enrollmentsCount,
          upcomingLiveCount,
          testsCount,
          totalRevenuePaise: revenueAgg._sum.amountPaise ?? 0,
        },
      };
    });
  }

  // ---------------- STUDENTS + CSV IMPORT ----------------

  async listStudents(tenantId: string, search?: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.student.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(search
            ? {
                OR: [
                  { rollNumber: { contains: search, mode: 'insensitive' } },
                  { user: { fullName: { contains: search, mode: 'insensitive' } } },
                  { user: { email: { contains: search, mode: 'insensitive' } } },
                ],
              }
            : {}),
        },
        include: { user: { select: { id: true, fullName: true, email: true, phone: true, isSuspended: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async createStudent(tenantId: string, dto: CreateStudentDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const studentRole = await tx.role.findFirst({ where: { slug: 'student' } });
      if (!studentRole) throw new BadRequestException('Student role not configured');

      const user = await tx.user.create({
        data: {
          tenantId,
          roleId: studentRole.id,
          fullName: dto.fullName,
          email: dto.email?.trim().toLowerCase(),
          phone: dto.phone?.trim(),
          passwordHash: hashPassword('Welcome@123'),
        },
      });

      return tx.student.create({
        data: {
          tenantId,
          userId: user.id,
          rollNumber: dto.rollNumber,
          batchName: dto.batchName,
          targetExam: dto.targetExam,
        },
        include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
      });
    });
  }

  async updateStudent(tenantId: string, studentId: string, dto: UpdateStudentDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.student.findFirst({
        where: { id: studentId, tenantId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Student not found');

      if (dto.fullName) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { fullName: dto.fullName },
        });
      }

      return tx.student.update({
        where: { id: studentId },
        data: {
          rollNumber: dto.rollNumber,
          batchName: dto.batchName,
          targetExam: dto.targetExam,
        },
        include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
      });
    });
  }

  async deleteStudent(tenantId: string, studentId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.student.findFirst({
        where: { id: studentId, tenantId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Student not found');

      const now = new Date();
      await tx.student.update({ where: { id: studentId }, data: { deletedAt: now } });
      await tx.user.update({ where: { id: existing.userId }, data: { deletedAt: now, isActive: false } });
      return { deleted: true, id: studentId };
    });
  }

  async importStudentsCsv(tenantId: string, dto: ImportStudentsCsvDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const studentRole = await tx.role.findFirst({ where: { slug: 'student' } });
      if (!studentRole) throw new BadRequestException('Student role not configured');

      let importedCount = 0;
      for (const row of dto.students) {
        const user = await tx.user.create({
          data: {
            tenantId,
            roleId: studentRole.id,
            fullName: row.fullName,
            email: row.email?.trim().toLowerCase(),
            phone: row.phone?.trim(),
            passwordHash: hashPassword('Welcome@123'),
          },
        });
        await tx.student.create({
          data: {
            tenantId,
            userId: user.id,
            rollNumber: row.rollNumber,
            batchName: row.batchName,
            targetExam: row.targetExam,
          },
        });
        importedCount++;
      }
      return { importedCount };
    });
  }

  // ---------------- TEACHERS ----------------

  async listTeachers(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.teacher.findMany({
        where: { tenantId, deletedAt: null },
        include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async createTeacher(tenantId: string, dto: CreateTeacherDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const teacherRole = await tx.role.findFirst({ where: { slug: 'teacher' } });
      if (!teacherRole) throw new BadRequestException('Teacher role not configured');

      const user = await tx.user.create({
        data: {
          tenantId,
          roleId: teacherRole.id,
          fullName: dto.fullName,
          email: dto.email.trim().toLowerCase(),
          phone: dto.phone?.trim(),
          passwordHash: hashPassword('Teacher@123'),
        },
      });

      return tx.teacher.create({
        data: {
          tenantId,
          userId: user.id,
          qualification: dto.qualification,
          specialization: dto.specialization,
        },
        include: { user: { select: { id: true, fullName: true, email: true } } },
      });
    });
  }

  async updateTeacher(
    tenantId: string,
    teacherId: string,
    dto: { fullName?: string; qualification?: string; specialization?: string },
  ) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.teacher.findFirst({ where: { id: teacherId, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Teacher not found');
      if (dto.fullName) {
        await tx.user.update({ where: { id: existing.userId }, data: { fullName: dto.fullName } });
      }
      return tx.teacher.update({
        where: { id: teacherId },
        data: { qualification: dto.qualification, specialization: dto.specialization },
        include: { user: { select: { id: true, fullName: true, email: true } } },
      });
    });
  }

  async deleteTeacher(tenantId: string, teacherId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.teacher.findFirst({ where: { id: teacherId, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Teacher not found');
      await tx.teacher.update({ where: { id: teacherId }, data: { deletedAt: new Date() } });
      return { deleted: true, id: teacherId };
    });
  }

  // ---------------- CATEGORIES, COURSES, SUBJECTS, CHAPTERS, VIDEOS ----------------

  async listCategories(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.category.findMany({ where: { tenantId, deletedAt: null }, orderBy: { sortOrder: 'asc' } }),
    );
  }

  async createCategory(tenantId: string, dto: CreateCategoryDto) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.category.create({ data: { tenantId, name: dto.name, slug: dto.slug.toLowerCase() } }),
    );
  }

  async updateCategory(tenantId: string, id: string, dto: { name?: string }) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.category.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Category not found');
      return tx.category.update({ where: { id }, data: { name: dto.name } });
    });
  }

  async deleteCategory(tenantId: string, id: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.category.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Category not found');
      await tx.category.update({ where: { id }, data: { deletedAt: new Date() } });
      return { deleted: true, id };
    });
  }

  async listCourses(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.course.findMany({
        where: { tenantId, deletedAt: null },
        include: {
          category: { select: { name: true } },
          _count: { select: { enrollments: true, subjects: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async createCourse(tenantId: string, dto: CreateCourseDto) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.course.create({
        data: {
          tenantId,
          title: dto.title,
          slug: dto.slug.toLowerCase(),
          description: dto.description,
          categoryId: dto.categoryId,
          teacherId: dto.teacherId,
          priceInPaise: dto.priceInPaise,
          isPublished: Boolean(dto.isPublished),
        },
      }),
    );
  }

  async toggleCoursePublish(tenantId: string, courseId: string, isPublished: boolean) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({ where: { id: courseId, tenantId, deletedAt: null } });
      if (!course) throw new NotFoundException('Course not found');
      return tx.course.update({ where: { id: courseId }, data: { isPublished } });
    });
  }

  async updateCourse(
    tenantId: string,
    courseId: string,
    dto: { title?: string; priceInPaise?: number; isPublished?: boolean },
  ) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({ where: { id: courseId, tenantId, deletedAt: null } });
      if (!course) throw new NotFoundException('Course not found');
      return tx.course.update({ where: { id: courseId }, data: dto });
    });
  }

  async deleteCourse(tenantId: string, courseId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({ where: { id: courseId, tenantId, deletedAt: null } });
      if (!course) throw new NotFoundException('Course not found');
      await tx.course.update({ where: { id: courseId }, data: { deletedAt: new Date() } });
      return { deleted: true, id: courseId };
    });
  }

  async listSubjects(tenantId: string, courseId?: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.subject.findMany({
        where: { tenantId, deletedAt: null, ...(courseId ? { courseId } : {}) },
        include: { course: { select: { title: true } } },
        orderBy: { sortOrder: 'asc' },
      }),
    );
  }

  async createSubject(tenantId: string, dto: CreateSubjectDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({ where: { id: dto.courseId, tenantId, deletedAt: null } });
      if (!course) throw new NotFoundException('Course not found');
      return tx.subject.create({ data: { tenantId, courseId: dto.courseId, title: dto.title } });
    });
  }

  async updateSubject(tenantId: string, id: string, dto: { title?: string }) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.subject.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Subject not found');
      return tx.subject.update({ where: { id }, data: { title: dto.title } });
    });
  }

  async deleteSubject(tenantId: string, id: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.subject.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Subject not found');
      await tx.subject.update({ where: { id }, data: { deletedAt: new Date() } });
      return { deleted: true, id };
    });
  }

  async listChapters(tenantId: string, subjectId?: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.chapter.findMany({
        where: { tenantId, deletedAt: null, ...(subjectId ? { subjectId } : {}) },
        include: { subject: { select: { title: true } } },
        orderBy: { sortOrder: 'asc' },
      }),
    );
  }

  async createChapter(tenantId: string, dto: CreateChapterDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const subject = await tx.subject.findFirst({ where: { id: dto.subjectId, tenantId, deletedAt: null } });
      if (!subject) throw new NotFoundException('Subject not found');
      return tx.chapter.create({ data: { tenantId, subjectId: dto.subjectId, title: dto.title } });
    });
  }

  async updateChapter(tenantId: string, id: string, dto: { title?: string }) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.chapter.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Chapter not found');
      return tx.chapter.update({ where: { id }, data: { title: dto.title } });
    });
  }

  async deleteChapter(tenantId: string, id: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.chapter.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Chapter not found');
      await tx.chapter.update({ where: { id }, data: { deletedAt: new Date() } });
      return { deleted: true, id };
    });
  }

  async listVideos(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.video.findMany({
        where: { tenantId, deletedAt: null },
        include: { lesson: { select: { title: true, chapter: { select: { title: true } } } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async createVideoLecture(tenantId: string, dto: CreateVideoLectureDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const chapter = await tx.chapter.findFirst({ where: { id: dto.chapterId, tenantId, deletedAt: null } });
      if (!chapter) throw new NotFoundException('Chapter not found');

      const lesson = await tx.lesson.create({
        data: {
          tenantId,
          chapterId: dto.chapterId,
          title: dto.title,
          type: dto.type ?? LessonType.VIDEO,
        },
      });

      return tx.video.create({
        data: {
          tenantId,
          lessonId: lesson.id,
          bunnyVideoId: dto.bunnyVideoId,
          bunnyLibraryId: dto.bunnyLibraryId,
          durationSeconds: dto.durationSeconds ?? 0,
          status: VideoStatus.READY,
        },
      });
    });
  }

  async deleteVideo(tenantId: string, videoId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const video = await tx.video.findFirst({
        where: { id: videoId, tenantId, deletedAt: null },
      });
      if (!video) throw new NotFoundException('Video lecture not found');

      const now = new Date();
      await tx.video.update({ where: { id: video.id }, data: { deletedAt: now } });
      await tx.lesson.update({ where: { id: video.lessonId }, data: { deletedAt: now } });
      await tx.liveClass.updateMany({
        where: { tenantId, lessonId: video.lessonId },
        data: { lessonId: null, recordingVideoId: null },
      });

      const localFile = path.join(
        process.cwd(),
        'uploads',
        'recordings',
        tenantId,
        `${video.bunnyVideoId}.webm`,
      );
      if (fs.existsSync(localFile)) {
        fs.unlinkSync(localFile);
      }

      return { deleted: true, id: video.id };
    });
  }

  // ---------------- LIVE CLASSES ----------------

  async listLiveClasses(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.liveClass.findMany({
        where: { tenantId, deletedAt: null },
        include: { course: { select: { title: true } } },
        orderBy: { scheduledAt: 'desc' },
      }),
    );
  }

  async scheduleLiveClass(tenantId: string, dto: CreateLiveClassDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({ where: { id: dto.courseId, tenantId, deletedAt: null } });
      if (!course) throw new NotFoundException('Course not found');

      return tx.liveClass.create({
        data: {
          tenantId,
          courseId: dto.courseId,
          teacherId: dto.teacherId,
          title: dto.title,
          provider: dto.provider,
          scheduledAt: new Date(dto.scheduledAt),
          durationMinutes: dto.durationMinutes ?? 60,
        },
      });
    });
  }

  async deleteLiveClass(tenantId: string, liveClassId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.liveClass.findFirst({
        where: { id: liveClassId, tenantId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Live class not found');
      await tx.liveClass.update({ where: { id: liveClassId }, data: { deletedAt: new Date() } });
      return { deleted: true, id: liveClassId };
    });
  }

  // ---------------- TESTS, QUESTION BANK & PERFORMANCE REPORTS ----------------

  async listTests(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.test.findMany({
        where: { tenantId, deletedAt: null },
        include: { _count: { select: { questions: true, attempts: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async createTest(tenantId: string, dto: CreateTestDto) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.test.create({
        data: {
          tenantId,
          courseId: dto.courseId,
          title: dto.title,
          durationMinutes: dto.durationMinutes,
          totalMarks: dto.totalMarks,
          negativeMarking: dto.negativeMarking ?? 0,
          isPublished: true,
        },
      }),
    );
  }

  async updateTest(
    tenantId: string,
    id: string,
    dto: { title?: string; durationMinutes?: number; totalMarks?: number; isPublished?: boolean },
  ) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.test.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Test not found');
      return tx.test.update({ where: { id }, data: dto });
    });
  }

  async deleteTest(tenantId: string, id: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.test.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Test not found');
      await tx.test.update({ where: { id }, data: { deletedAt: new Date() } });
      return { deleted: true, id };
    });
  }

  async listQuestions(tenantId: string, subjectId?: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.question.findMany({
        where: { tenantId, deletedAt: null, ...(subjectId ? { subjectId } : {}) },
        include: {
          subject: { select: { id: true, title: true } },
          options: { orderBy: { sortOrder: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async createQuestion(tenantId: string, dto: CreateQuestionDto) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.question.create({
        data: {
          tenantId,
          subjectId: dto.subjectId,
          questionType: dto.questionType,
          difficulty: dto.difficulty,
          promptText: dto.promptText,
          promptLatex: dto.promptLatex,
          marks: dto.marks ?? 4,
          negativeMarks: dto.negativeMarks ?? 1,
          options: {
            create: dto.options.map((o, idx) => ({
              tenantId,
              label: o.label,
              optionText: o.optionText,
              isCorrect: o.isCorrect,
              sortOrder: idx + 1,
            })),
          },
        },
        include: { subject: { select: { id: true, title: true } }, options: true },
      }),
    );
  }

  async updateQuestion(tenantId: string, id: string, dto: { promptText?: string }) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.question.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Question not found');
      return tx.question.update({ where: { id }, data: { promptText: dto.promptText } });
    });
  }

  async deleteQuestion(tenantId: string, id: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.question.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Question not found');
      await tx.question.update({ where: { id }, data: { deletedAt: new Date() } });
      return { deleted: true, id };
    });
  }

  async getPerformanceReports(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.result.findMany({
        where: { tenantId },
        include: {
          test: { select: { title: true, totalMarks: true } },
          student: { include: { user: { select: { fullName: true, email: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    );
  }

  // ---------------- STUDY MATERIALS (PDF NOTES & E-BOOKS) ----------------

  async listStudyMaterials(tenantId: string, type?: MaterialType) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.studyMaterial.findMany({
        where: { tenantId, deletedAt: null, ...(type ? { materialType: type } : {}) },
        include: { course: { select: { title: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async createStudyMaterial(tenantId: string, dto: CreateStudyMaterialDto) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.studyMaterial.create({
        data: {
          tenantId,
          courseId: dto.courseId,
          title: dto.title,
          materialType: dto.materialType,
          s3Key: dto.s3Key,
          watermarkEnabled: dto.watermarkEnabled ?? true,
        },
      }),
    );
  }

  async updateStudyMaterial(
    tenantId: string,
    id: string,
    dto: { title?: string; s3Key?: string; watermarkEnabled?: boolean },
  ) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.studyMaterial.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Study material not found');
      return tx.studyMaterial.update({ where: { id }, data: dto });
    });
  }

  async deleteStudyMaterial(tenantId: string, id: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.studyMaterial.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Study material not found');
      await tx.studyMaterial.update({ where: { id }, data: { deletedAt: new Date() } });
      return { deleted: true, id };
    });
  }

  // ---------------- PAYMENTS, COUPONS, NOTIFICATIONS, BRANDING ----------------

  async listPaymentsAndRevenue(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const [payments, agg] = await Promise.all([
        tx.payment.findMany({
          where: { tenantId },
          include: {
            order: {
              select: {
                orderNumber: true,
                course: { select: { title: true } },
                student: { include: { user: { select: { fullName: true, email: true } } } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        tx.payment.aggregate({
          where: { tenantId, status: PaymentStatus.CAPTURED },
          _sum: { amountPaise: true },
        }),
      ]);

      return {
        totalRevenuePaise: agg._sum.amountPaise ?? 0,
        payments,
      };
    });
  }

  async listCoupons(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.coupon.findMany({ where: { tenantId, deletedAt: null }, orderBy: { createdAt: 'desc' } }),
    );
  }

  async createCoupon(tenantId: string, dto: CreateCouponDto) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.coupon.create({
        data: {
          tenantId,
          code: dto.code.toUpperCase(),
          discountType: dto.discountType,
          discountValue: dto.discountValue,
          maxUses: dto.maxUses,
        },
      }),
    );
  }

  async toggleCoupon(tenantId: string, id: string, isActive: boolean) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.coupon.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Coupon not found');
      return tx.coupon.update({ where: { id }, data: { isActive } });
    });
  }

  async deleteCoupon(tenantId: string, id: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.coupon.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Coupon not found');
      await tx.coupon.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
      return { deleted: true, id };
    });
  }

  async listNotifications(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.notification.findMany({
        where: { tenantId },
        include: { user: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    );
  }

  async sendNotification(tenantId: string, dto: SendInstituteNotificationDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const users = await tx.user.findMany({
        where: { tenantId, deletedAt: null, isActive: true },
        select: { id: true },
      });

      if (users.length === 0) return { sentCount: 0 };

      await tx.notification.createMany({
        data: users.map((u) => ({
          tenantId,
          userId: u.id,
          title: dto.title,
          body: dto.body,
          channel: NotificationChannel.IN_APP,
        })),
      });
      return { sentCount: users.length };
    });
  }

  async deleteNotification(tenantId: string, id: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const existing = await tx.notification.findFirst({ where: { id, tenantId } });
      if (!existing) throw new NotFoundException('Notification not found');
      await tx.notification.delete({ where: { id } });
      return { deleted: true, id };
    });
  }

  async getBranding(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.whiteLabelSetting.findUnique({ where: { tenantId } }),
    );
  }

  async updateBranding(tenantId: string, dto: UpdateInstituteBrandingDto) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.whiteLabelSetting.upsert({
        where: { tenantId },
        update: dto,
        create: { tenantId, appName: dto.appName ?? 'My Institute', ...dto },
      }),
    );
  }
}

