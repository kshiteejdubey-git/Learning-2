import {
  BillingCycle,
  DifficultyLevel,
  DiscountType,
  DomainSslStatus,
  InstituteStatus,
  LessonType,
  MaterialType,
  PlanType,
  PrismaClient,
  QuestionType,
  SubscriptionPlanTier,
  SubscriptionStatus,
  VideoStatus,
} from '@prisma/client';
import { randomBytes, scryptSync } from 'crypto';

const prisma = new PrismaClient();

function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main(): Promise<void> {
  const defaultSeedPassword = process.env.SEED_DEFAULT_PASSWORD ?? 'ChangeMeOnFirstLogin!123';
  const passwordHash = hashPassword(defaultSeedPassword);

  // 1. Seed Global Permissions Catalog
  const permissionDefs = [
    { code: 'platform:manage', module: 'SUPER_ADMIN', description: 'Manage platform & tenants' },
    { code: 'institute:manage', module: 'INSTITUTE', description: 'Manage institute settings' },
    { code: 'user:read', module: 'USERS', description: 'View institute users and login history' },
    { code: 'user:suspend', module: 'USERS', description: 'Suspend or unsuspend user accounts' },
    { code: 'course:write', module: 'COURSES', description: 'Create and edit courses' },
    { code: 'course:read', module: 'COURSES', description: 'View published courses' },
    { code: 'test:write', module: 'TESTS', description: 'Create tests and questions' },
    { code: 'test:attempt', module: 'TESTS', description: 'Attempt published tests' },
    { code: 'payment:read', module: 'PAYMENTS', description: 'View student orders & payments' },
    { code: 'whitelabel:manage', module: 'WHITE_LABEL', description: 'Manage branding & domains' },
  ];

  const permissions = await Promise.all(
    permissionDefs.map((p) =>
      prisma.permission.upsert({
        where: { code: p.code },
        update: { module: p.module, description: p.description },
        create: p,
      }),
    ),
  );
  const permByCode = new Map(permissions.map((p) => [p.code, p.id]));

  // 2. Seed System Roles (tenantId = null)
  const roleDefs = [
    {
      slug: 'super_admin',
      name: 'Super Admin',
      perms: permissionDefs.map((p) => p.code),
    },
    {
      slug: 'institute_owner',
      name: 'Institute Owner',
      perms: [
        'institute:manage',
        'user:read',
        'user:suspend',
        'course:write',
        'course:read',
        'test:write',
        'payment:read',
        'whitelabel:manage',
      ],
    },
    {
      slug: 'institute_admin',
      name: 'Institute Admin',
      perms: [
        'institute:manage',
        'user:read',
        'user:suspend',
        'course:write',
        'course:read',
        'test:write',
        'payment:read',
        'whitelabel:manage',
      ],
    },
    {
      slug: 'teacher',
      name: 'Teacher',
      perms: ['course:write', 'course:read', 'test:write'],
    },
    {
      slug: 'student',
      name: 'Student',
      perms: ['course:read', 'test:attempt'],
    },
  ];

  const rolesBySlug = new Map<string, string>();
  for (const r of roleDefs) {
    const existing = await prisma.role.findFirst({
      where: { tenantId: null, slug: r.slug },
    });

    const role =
      existing ??
      (await prisma.role.create({
        data: {
          tenantId: null,
          slug: r.slug,
          name: r.name,
          isSystem: true,
        },
      }));

    rolesBySlug.set(r.slug, role.id);

    for (const code of r.perms) {
      const permissionId = permByCode.get(code);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  // 3. Seed Platform Super Admin User (tenantId = null)
  const superAdminEmail = 'superadmin@lmsplatform.local';
  const existingSuperAdmin = await prisma.user.findFirst({
    where: { tenantId: null, email: superAdminEmail },
  });

  const superAdmin =
    existingSuperAdmin ??
    (await prisma.user.create({
      data: {
        tenantId: null,
        roleId: rolesBySlug.get('super_admin')!,
        email: superAdminEmail,
        fullName: 'Platform Super Admin',
        passwordHash,
      },
    }));

  // 4. Seed Anchor Customer: Naushad Chemistry Classes
  const institute = await prisma.institute.upsert({
    where: { slug: 'naushad-chemistry' },
    update: { name: 'Naushad Chemistry Classes', status: InstituteStatus.ACTIVE },
    create: {
      slug: 'naushad-chemistry',
      name: 'Naushad Chemistry Classes',
      email: 'admin@naushadchemistry.local',
      phone: '+919876543210',
      status: InstituteStatus.ACTIVE,
      planType: PlanType.WHITE_LABEL,
    },
  });

  const tenantId = institute.id;

  await prisma.instituteSetting.upsert({
    where: { tenantId },
    update: {},
    create: {
      tenantId,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      maxConcurrentDevices: 2,
      allowOfflineDownloads: true,
      enableWatermarking: true,
      supportEmail: 'support@naushadchemistry.local',
    },
  });

  await prisma.whiteLabelSetting.upsert({
    where: { tenantId },
    update: {},
    create: {
      tenantId,
      appName: 'Naushad Chemistry Classes',
      primaryColor: '#0F766E',
      secondaryColor: '#134E4A',
      androidPackageId: 'com.naushadchemistry.app',
      isPublished: false,
    },
  });

  await prisma.domain.upsert({
    where: { hostname: 'classes.naushadchemistry.local' },
    update: {},
    create: {
      tenantId,
      hostname: 'classes.naushadchemistry.local',
      isPrimary: true,
      sslStatus: DomainSslStatus.ACTIVE,
      verifiedAt: new Date(),
    },
  });

  // 5. Platform SaaS Subscription (Institute -> Platform)
  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const existingSub = await prisma.subscription.findFirst({ where: { tenantId } });
  if (!existingSub) {
    await prisma.subscription.create({
      data: {
        tenantId,
        planTier: SubscriptionPlanTier.WHITE_LABEL_PRO,
        billingCycle: BillingCycle.MONTHLY,
        amountPaise: 999900, // INR 9,999/month
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: now,
        currentPeriodEnd: nextMonth,
        maxStudents: 5000,
        maxStorageGb: 500,
      },
    });
  }

  // 6. Seed Institute Owner, Teacher (Naushad Sir) & Sample Student
  await prisma.user.upsert({
    where: { tenantId_email: { tenantId, email: 'admin@naushadchemistry.local' } },
    update: {},
    create: {
      tenantId,
      roleId: rolesBySlug.get('institute_owner')!,
      email: 'admin@naushadchemistry.local',
      phone: '+919876543210',
      fullName: 'Naushad Chemistry Owner',
      passwordHash,
    },
  });

  const teacherUser = await prisma.user.upsert({
    where: { tenantId_email: { tenantId, email: 'naushad@naushadchemistry.local' } },
    update: {},
    create: {
      tenantId,
      roleId: rolesBySlug.get('teacher')!,
      email: 'naushad@naushadchemistry.local',
      phone: '+919876500001',
      fullName: 'Prof. Naushad Ahmad',
      passwordHash,
    },
  });

  const teacher = await prisma.teacher.upsert({
    where: { tenantId_userId: { tenantId, userId: teacherUser.id } },
    update: {},
    create: {
      tenantId,
      userId: teacherUser.id,
      qualification: 'M.Sc. Chemistry',
      specialization: 'Organic & Physical Chemistry (JEE / NEET)',
      bio: '12+ years mentoring JEE and NEET top rankers.',
    },
  });

  const studentUser = await prisma.user.upsert({
    where: { tenantId_email: { tenantId, email: 'student1@naushadchemistry.local' } },
    update: {},
    create: {
      tenantId,
      roleId: rolesBySlug.get('student')!,
      email: 'student1@naushadchemistry.local',
      phone: '+919876500002',
      fullName: 'Aarav Sharma',
      passwordHash,
    },
  });

  const student = await prisma.student.upsert({
    where: { tenantId_userId: { tenantId, userId: studentUser.id } },
    update: {},
    create: {
      tenantId,
      userId: studentUser.id,
      rollNumber: 'NCC-2026-001',
      batchName: 'JEE Target 2027',
      targetExam: 'JEE Advanced',
    },
  });

  // 7. Seed Category, Course, Subject, Chapter, Lesson, Video & Study Material
  const category = await prisma.category.upsert({
    where: { tenantId_slug: { tenantId, slug: 'jee-chemistry' } },
    update: {},
    create: {
      tenantId,
      name: 'JEE Chemistry',
      slug: 'jee-chemistry',
      sortOrder: 1,
    },
  });

  const course = await prisma.course.upsert({
    where: { tenantId_slug: { tenantId, slug: 'organic-chemistry-mastery' } },
    update: {},
    create: {
      tenantId,
      categoryId: category.id,
      teacherId: teacher.id,
      title: 'Organic Chemistry Mastery (JEE & NEET)',
      slug: 'organic-chemistry-mastery',
      description: 'Complete mechanism-driven Organic Chemistry course with DPPs and test series.',
      priceInPaise: 499900, // INR 4,999
      discountPriceInPaise: 349900, // INR 3,499
      validityDays: 365,
      isPublished: true,
    },
  });

  const existingSubject = await prisma.subject.findFirst({
    where: { tenantId, courseId: course.id },
  });

  if (!existingSubject) {
    const subject = await prisma.subject.create({
      data: { tenantId, courseId: course.id, title: 'General Organic Chemistry (GOC)', sortOrder: 1 },
    });
    const chapter = await prisma.chapter.create({
      data: { tenantId, subjectId: subject.id, title: 'Inductive & Resonance Effects', sortOrder: 1 },
    });
    const videoLesson = await prisma.lesson.create({
      data: {
        tenantId,
        chapterId: chapter.id,
        title: 'Lecture 1: Electronic Displacements',
        type: LessonType.VIDEO,
        isFreePreview: true,
        sortOrder: 1,
      },
    });
    await prisma.video.create({
      data: {
        tenantId,
        lessonId: videoLesson.id,
        bunnyVideoId: 'demo-bunny-video-001',
        bunnyLibraryId: 'demo-library-001',
        durationSeconds: 2700,
        status: VideoStatus.READY,
      },
    });
    const notesLesson = await prisma.lesson.create({
      data: {
        tenantId,
        chapterId: chapter.id,
        title: 'GOC Handwritten Notes & DPP-1',
        type: LessonType.PDF,
        isFreePreview: false,
        sortOrder: 2,
      },
    });
    await prisma.studyMaterial.create({
      data: {
        tenantId,
        courseId: course.id,
        lessonId: notesLesson.id,
        title: 'GOC Lecture 1 Notes',
        materialType: MaterialType.PDF_NOTES,
        s3Key: `tenants/${tenantId}/materials/goc-lecture-1.pdf`,
        fileSizeBytes: 1024 * 850,
        watermarkEnabled: true,
      },
    });

    // 8. Seed Sample Test & Chemistry Question
    const test = await prisma.test.create({
      data: {
        tenantId,
        courseId: course.id,
        title: 'GOC Practice Test 1',
        durationMinutes: 30,
        totalMarks: 4,
        negativeMarking: 1,
        isPublished: true,
      },
    });
    const question = await prisma.question.create({
      data: {
        tenantId,
        subjectId: subject.id,
        createdByTeacherId: teacher.id,
        questionType: QuestionType.SINGLE_MCQ,
        difficulty: DifficultyLevel.MEDIUM,
        promptText: 'Which electronic effect operates permanently through sigma bonds?',
        promptLatex: '\\text{Identify the permanent } \\sigma\\text{-bond effect:}',
        explanationText: 'The inductive effect (-I / +I) is a permanent polarization transmitted along sigma bonds.',
        marks: 4,
        negativeMarks: 1,
        options: {
          create: [
            { tenantId, label: 'A', optionText: 'Inductive Effect', isCorrect: true, sortOrder: 1 },
            { tenantId, label: 'B', optionText: 'Electromeric Effect', isCorrect: false, sortOrder: 2 },
            { tenantId, label: 'C', optionText: 'Resonance Effect', isCorrect: false, sortOrder: 3 },
            { tenantId, label: 'D', optionText: 'Hyperconjugation', isCorrect: false, sortOrder: 4 },
          ],
        },
      },
    });
    await prisma.testQuestion.create({
      data: { tenantId, testId: test.id, questionId: question.id, sortOrder: 1 },
    });
  }

  // 9. Seed Coupon & Transactional Enrollment Sample
  await prisma.coupon.upsert({
    where: { tenantId_code: { tenantId, code: 'NAUSHAD20' } },
    update: {},
    create: {
      tenantId,
      code: 'NAUSHAD20',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 20,
      maxUses: 500,
      isActive: true,
    },
  });

  // Audit Log entry for initial provisioning
  await prisma.auditLog.create({
    data: {
      tenantId,
      actorUserId: superAdmin.id,
      action: 'TENANT_SEEDED',
      entityType: 'Institute',
      entityId: tenantId,
      newValues: { slug: institute.slug, planType: institute.planType },
    },
  });

  // eslint-disable-next-line no-console
  console.log(
    `Seeded Platform Super Admin (${superAdmin.email}) and Anchor Tenant (${institute.name}, id=${tenantId}, student=${student.rollNumber}).`,
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

