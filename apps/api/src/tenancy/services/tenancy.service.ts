import { Injectable, NotFoundException } from '@nestjs/common';
import { InstituteStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { TenantResolverService } from '../../auth/services/tenant-resolver.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateDomainDto,
  UpdateInstituteSettingsDto,
  UpdateWhiteLabelDto,
} from '../dto/tenancy.dto';

@Injectable()
export class TenancyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantResolver: TenantResolverService,
  ) {}

  async listPublicInstitutes() {
    return this.prisma.institute.findMany({
      where: {
        deletedAt: null,
        status: { in: [InstituteStatus.ACTIVE, InstituteStatus.TRIAL] },
      },
      select: {
        slug: true,
        name: true,
        planType: true,
        whiteLabelSetting: {
          select: {
            appName: true,
            primaryColor: true,
            secondaryColor: true,
            logoUrl: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async resolvePublicBranding(host?: string, slug?: string) {
    const resolved = await this.tenantResolver.resolveTenant({
      host,
      instituteSlug: slug,
      required: true,
    });

    const institute = await this.prisma.institute.findUnique({
      where: { id: resolved!.id },
      select: {
        slug: true,
        name: true,
        planType: true,
        status: true,
        whiteLabelSetting: {
          select: {
            appName: true,
            primaryColor: true,
            secondaryColor: true,
            logoUrl: true,
            faviconUrl: true,
            splashScreenUrl: true,
            androidPackageId: true,
          },
        },
      },
    });

    return institute;
  }

  async getInstituteSettings(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const settings = await tx.instituteSetting.findUnique({
        where: { tenantId },
      });
      if (!settings) {
        throw new NotFoundException('Institute settings not found');
      }
      return settings;
    });
  }

  async updateInstituteSettings(tenantId: string, dto: UpdateInstituteSettingsDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      return tx.instituteSetting.upsert({
        where: { tenantId },
        update: dto,
        create: { tenantId, ...dto },
      });
    });
  }

  async getWhiteLabelSettings(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const wl = await tx.whiteLabelSetting.findUnique({ where: { tenantId } });
      if (!wl) {
        throw new NotFoundException('White-label configuration not found');
      }
      return wl;
    });
  }

  async updateWhiteLabelSettings(tenantId: string, dto: UpdateWhiteLabelDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      return tx.whiteLabelSetting.upsert({
        where: { tenantId },
        update: dto,
        create: {
          tenantId,
          appName: dto.appName ?? 'LMS App',
          ...dto,
        },
      });
    });
  }

  async listDomains(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.domain.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' } }),
    );
  }

  async addDomain(tenantId: string, dto: CreateDomainDto) {
    const verificationToken = `lms-verify-${randomBytes(12).toString('hex')}`;
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      if (dto.isPrimary) {
        await tx.domain.updateMany({
          where: { tenantId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.domain.create({
        data: {
          tenantId,
          hostname: dto.hostname.trim().toLowerCase(),
          isPrimary: Boolean(dto.isPrimary),
          verificationToken,
        },
      });
    });
  }

  // Tenant-isolated resource accessors (students, courses, payments, teachers, study materials)

  async getStudents(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.student.findMany({
        where: { tenantId, deletedAt: null },
        include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
      }),
    );
  }

  async getTeachers(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.teacher.findMany({
        where: { tenantId, deletedAt: null },
        include: { user: { select: { id: true, fullName: true, email: true } } },
      }),
    );
  }

  async getCourses(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.course.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async getCourseById(tenantId: string, courseId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const course = await tx.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null },
      });
      if (!course) {
        throw new NotFoundException('Course not found in this institute');
      }
      return course;
    });
  }

  async getPayments(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.payment.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async getStudyMaterials(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.studyMaterial.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }
}

