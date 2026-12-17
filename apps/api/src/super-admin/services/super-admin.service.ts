import { Injectable, NotFoundException } from '@nestjs/common';
import {
  BillingCycle,
  DomainSslStatus,
  InstituteStatus,
  NotificationChannel,
  Prisma,
  SubscriptionStatus,
  TicketPriority,
  TicketStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  BroadcastNotificationDto,
  CreateInstituteDto,
  PaginationQueryDto,
  UpdatePlatformSettingsDto,
  UpdateTicketDto,
  UpsertSubscriptionPlanDto,
} from '../dto/super-admin.dto';

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

@Injectable()
export class SuperAdminService {
  constructor(private readonly prisma: PrismaService) {}

  private paginate<T>(items: T[], total: number, page: number, pageSize: number): PaginatedResult<T> {
    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getDashboardOverview() {
    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [
          totalInstitutes,
          activeInstitutes,
          suspendedInstitutes,
          totalStudents,
          activeSubscriptions,
          storageAgg,
          activeSubsList,
          recentAuditLogs,
        ] = await Promise.all([
          tx.institute.count({ where: { deletedAt: null } }),
          tx.institute.count({ where: { deletedAt: null, status: InstituteStatus.ACTIVE } }),
          tx.institute.count({ where: { deletedAt: null, status: InstituteStatus.SUSPENDED } }),
          tx.student.count({ where: { deletedAt: null } }),
          tx.subscription.count({ where: { status: SubscriptionStatus.ACTIVE } }),
          tx.studyMaterial.aggregate({
            where: { deletedAt: null },
            _sum: { fileSizeBytes: true },
          }),
          tx.subscription.findMany({
            where: { status: SubscriptionStatus.ACTIVE },
            select: { amountPaise: true, billingCycle: true, planTier: true, createdAt: true },
          }),
          tx.auditLog.findMany({
            orderBy: { createdAt: 'desc' },
            take: 8,
            include: {
              institute: { select: { name: true, slug: true } },
              actor: { select: { fullName: true, email: true } },
            },
          }),
        ]);

        let monthlyRevenuePaise = 0;
        let annualRevenuePaise = 0;
        const planDistribution: Record<string, number> = {
          STARTER: 0,
          GROWTH: 0,
          WHITE_LABEL_PRO: 0,
        };

        for (const sub of activeSubsList) {
          planDistribution[sub.planTier] = (planDistribution[sub.planTier] ?? 0) + 1;
          if (sub.billingCycle === BillingCycle.MONTHLY) {
            monthlyRevenuePaise += sub.amountPaise;
            annualRevenuePaise += sub.amountPaise * 12;
          } else {
            annualRevenuePaise += sub.amountPaise;
            monthlyRevenuePaise += Math.round(sub.amountPaise / 12);
          }
        }

        return {
          metrics: {
            totalInstitutes,
            activeInstitutes,
            suspendedInstitutes,
            totalStudents,
            monthlyRevenuePaise,
            annualRevenuePaise,
            activeSubscriptions,
            storageUsageBytes: storageAgg._sum.fileSizeBytes ?? 0,
          },
          planDistribution,
          recentAuditLogs,
        };
      },
      { bypassRls: true },
    );
  }

  async listInstitutes(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.InstituteWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status as InstituteStatus } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.institute.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            orderBy: { createdAt: 'desc' },
            include: {
              _count: { select: { students: true, courses: true, teachers: true } },
              subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 },
            },
          }),
          tx.institute.count({ where }),
        ]);
        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async createInstitute(dto: CreateInstituteDto, actorUserId: string) {
    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const institute = await tx.institute.create({
          data: {
            name: dto.name,
            slug: dto.slug.toLowerCase(),
            email: dto.email.toLowerCase(),
            phone: dto.phone,
            planType: dto.planType,
            status: InstituteStatus.TRIAL,
            settings: { create: {} },
            whiteLabelSetting: {
              create: { appName: dto.name },
            },
          },
        });
        await tx.auditLog.create({
          data: {
            tenantId: institute.id,
            actorUserId,
            action: 'INSTITUTE_CREATED',
            entityType: 'Institute',
            entityId: institute.id,
            newValues: { slug: institute.slug, planType: institute.planType },
          },
        });
        return institute;
      },
      { bypassRls: true },
    );
  }

  async updateInstituteStatus(id: string, status: InstituteStatus, actorUserId: string) {
    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const existing = await tx.institute.findUnique({ where: { id } });
        if (!existing) throw new NotFoundException('Institute not found');
        const updated = await tx.institute.update({ where: { id }, data: { status } });
        await tx.auditLog.create({
          data: {
            tenantId: id,
            actorUserId,
            action: 'INSTITUTE_STATUS_UPDATED',
            entityType: 'Institute',
            entityId: id,
            oldValues: { status: existing.status },
            newValues: { status },
          },
        });
        return updated;
      },
      { bypassRls: true },
    );
  }

  async listSubscriptionPlans() {
    return this.prisma.withTenantContext(
      null,
      (tx) => tx.subscriptionPlan.findMany({ orderBy: { monthlyPricePaise: 'asc' } }),
      { bypassRls: true },
    );
  }

  async upsertSubscriptionPlan(dto: UpsertSubscriptionPlanDto) {
    return this.prisma.withTenantContext(
      null,
      (tx) =>
        tx.subscriptionPlan.upsert({
          where: { tier: dto.tier },
          update: dto,
          create: dto,
        }),
      { bypassRls: true },
    );
  }

  async listSubscriptions(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.SubscriptionWhereInput = {
      ...(query.status ? { status: query.status as SubscriptionStatus } : {}),
      ...(query.search
        ? { institute: { name: { contains: query.search, mode: 'insensitive' } } }
        : {}),
    };

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.subscription.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            orderBy: { createdAt: 'desc' },
            include: { institute: { select: { id: true, name: true, slug: true } } },
          }),
          tx.subscription.count({ where }),
        ]);
        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async updateSubscriptionStatus(id: string, status: SubscriptionStatus) {
    return this.prisma.withTenantContext(
      null,
      (tx) => tx.subscription.update({ where: { id }, data: { status } }),
      { bypassRls: true },
    );
  }

  async getRevenueAnalytics() {
    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const subs = await tx.subscription.findMany({
          include: { institute: { select: { name: true, slug: true, planType: true } } },
          orderBy: { createdAt: 'desc' },
        });

        const byTier = subs.reduce<Record<string, { count: number; mrrPaise: number }>>((acc, s) => {
          if (s.status !== SubscriptionStatus.ACTIVE) return acc;
          const mrr =
            s.billingCycle === BillingCycle.MONTHLY ? s.amountPaise : Math.round(s.amountPaise / 12);
          acc[s.planTier] = acc[s.planTier] ?? { count: 0, mrrPaise: 0 };
          acc[s.planTier].count += 1;
          acc[s.planTier].mrrPaise += mrr;
          return acc;
        }, {});

        const totalMrrPaise = Object.values(byTier).reduce((sum, item) => sum + item.mrrPaise, 0);

        return {
          totalMrrPaise,
          totalArrPaise: totalMrrPaise * 12,
          byTier,
          recentSubscriptions: subs.slice(0, 12),
        };
      },
      { bypassRls: true },
    );
  }

  async getStorageUsage(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.InstituteWhereInput = {
      deletedAt: null,
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
    };

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [institutes, total] = await Promise.all([
          tx.institute.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            select: {
              id: true,
              name: true,
              slug: true,
              subscriptions: { orderBy: { createdAt: 'desc' }, take: 1, select: { maxStorageGb: true } },
              studyMaterials: {
                where: { deletedAt: null },
                select: { fileSizeBytes: true },
              },
            },
          }),
          tx.institute.count({ where }),
        ]);

        const items = institutes.map((inst) => ({
          instituteId: inst.id,
          name: inst.name,
          slug: inst.slug,
          filesCount: inst.studyMaterials.length,
          usedBytes: inst.studyMaterials.reduce((s, m) => s + m.fileSizeBytes, 0),
          quotaGb: inst.subscriptions[0]?.maxStorageGb ?? 50,
        }));

        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async getVideoUsage(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.InstituteWhereInput = {
      deletedAt: null,
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
    };

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [institutes, total] = await Promise.all([
          tx.institute.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            select: {
              id: true,
              name: true,
              slug: true,
              videos: {
                where: { deletedAt: null },
                select: { durationSeconds: true, status: true },
              },
            },
          }),
          tx.institute.count({ where }),
        ]);

        const items = institutes.map((inst) => ({
          instituteId: inst.id,
          name: inst.name,
          slug: inst.slug,
          videoCount: inst.videos.length,
          readyCount: inst.videos.filter((v) => v.status === 'READY').length,
          totalDurationSeconds: inst.videos.reduce((s, v) => s + v.durationSeconds, 0),
        }));

        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async listWhiteLabelConfigs(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.WhiteLabelSettingWhereInput = query.search
      ? {
          OR: [
            { appName: { contains: query.search, mode: 'insensitive' } },
            { androidPackageId: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {};

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.whiteLabelSetting.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            orderBy: { updatedAt: 'desc' },
            include: { institute: { select: { id: true, name: true, slug: true, planType: true } } },
          }),
          tx.whiteLabelSetting.count({ where }),
        ]);
        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async toggleWhiteLabelPublish(id: string, isPublished: boolean) {
    return this.prisma.withTenantContext(
      null,
      (tx) => tx.whiteLabelSetting.update({ where: { id }, data: { isPublished } }),
      { bypassRls: true },
    );
  }

  async listDomains(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.DomainWhereInput = {
      ...(query.status ? { sslStatus: query.status as DomainSslStatus } : {}),
      ...(query.search ? { hostname: { contains: query.search, mode: 'insensitive' } } : {}),
    };

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.domain.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            orderBy: { createdAt: 'desc' },
            include: { institute: { select: { id: true, name: true, slug: true } } },
          }),
          tx.domain.count({ where }),
        ]);
        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async updateDomainStatus(id: string, sslStatus: DomainSslStatus) {
    return this.prisma.withTenantContext(
      null,
      (tx) =>
        tx.domain.update({
          where: { id },
          data: {
            sslStatus,
            verifiedAt: sslStatus === DomainSslStatus.ACTIVE ? new Date() : null,
          },
        }),
      { bypassRls: true },
    );
  }

  async listSupportTickets(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.SupportTicketWhereInput = {
      ...(query.status ? { status: query.status as TicketStatus } : {}),
      ...(query.filter ? { priority: query.filter as TicketPriority } : {}),
      ...(query.search ? { subject: { contains: query.search, mode: 'insensitive' } } : {}),
    };

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.supportTicket.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            orderBy: { createdAt: 'desc' },
            include: { institute: { select: { id: true, name: true, slug: true } } },
          }),
          tx.supportTicket.count({ where }),
        ]);
        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async updateSupportTicket(id: string, dto: UpdateTicketDto) {
    return this.prisma.withTenantContext(
      null,
      (tx) =>
        tx.supportTicket.update({
          where: { id },
          data: {
            ...dto,
            resolvedAt: dto.status === TicketStatus.RESOLVED ? new Date() : undefined,
          },
        }),
      { bypassRls: true },
    );
  }

  async listNotifications(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.notification.findMany({
            skip: (page - 1) * pageSize,
            take: pageSize,
            orderBy: { createdAt: 'desc' },
            include: {
              institute: { select: { name: true, slug: true } },
              user: { select: { fullName: true, email: true } },
            },
          }),
          tx.notification.count(),
        ]);
        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async broadcastNotification(dto: BroadcastNotificationDto) {
    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const admins = await tx.user.findMany({
          where: {
            deletedAt: null,
            tenantId: { not: null },
            role: { slug: { in: ['institute_owner', 'institute_admin'] } },
          },
          select: { id: true, tenantId: true },
        });

        if (admins.length === 0) return { sentCount: 0 };

        await tx.notification.createMany({
          data: admins
            .filter((a): a is { id: string; tenantId: string } => Boolean(a.tenantId))
            .map((a) => ({
              tenantId: a.tenantId,
              userId: a.id,
              title: dto.title,
              body: dto.body,
              channel: NotificationChannel.IN_APP,
            })),
        });

        return { sentCount: admins.length };
      },
      { bypassRls: true },
    );
  }

  async listAdminUsers(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      role: {
        slug: query.filter
          ? query.filter.toLowerCase()
          : { in: ['super_admin', 'institute_owner', 'institute_admin'] },
      },
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.user.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              tenantId: true,
              fullName: true,
              email: true,
              phone: true,
              isActive: true,
              isSuspended: true,
              lastLoginAt: true,
              createdAt: true,
              role: { select: { slug: true, name: true } },
              institute: { select: { name: true, slug: true } },
            },
          }),
          tx.user.count({ where }),
        ]);
        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async listAuditLogs(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 15;
    const where: Prisma.AuditLogWhereInput = {
      ...(query.filter ? { entityType: query.filter } : {}),
      ...(query.search
        ? {
            OR: [
              { action: { contains: query.search, mode: 'insensitive' } },
              { entityType: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.auditLog.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            orderBy: { createdAt: 'desc' },
            include: {
              institute: { select: { name: true, slug: true } },
              actor: { select: { fullName: true, email: true } },
            },
          }),
          tx.auditLog.count({ where }),
        ]);
        return this.paginate(items, total, page, pageSize);
      },
      { bypassRls: true },
    );
  }

  async getPlatformSettings() {
    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        return tx.platformSetting.upsert({
          where: { key: 'default' },
          update: {},
          create: { key: 'default' },
        });
      },
      { bypassRls: true },
    );
  }

  async updatePlatformSettings(dto: UpdatePlatformSettingsDto, actorUserId: string) {
    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const updated = await tx.platformSetting.upsert({
          where: { key: 'default' },
          update: dto,
          create: { key: 'default', ...dto },
        });
        await tx.auditLog.create({
          data: {
            tenantId: null,
            actorUserId,
            action: 'PLATFORM_SETTINGS_UPDATED',
            entityType: 'PlatformSetting',
            entityId: updated.id,
            newValues: dto as Prisma.InputJsonValue,
          },
        });
        return updated;
      },
      { bypassRls: true },
    );
  }
}

