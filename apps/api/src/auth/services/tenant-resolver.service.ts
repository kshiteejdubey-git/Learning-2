import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InstituteStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface ResolvedTenant {
  id: string;
  slug: string;
  name: string;
  status: InstituteStatus;
}

@Injectable()
export class TenantResolverService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves an institute strictly on the backend from a custom domain hostname
   * or an explicit institute slug. Never trusts raw tenantId from the client.
   */
  async resolveTenant(options: {
    host?: string;
    instituteSlug?: string;
    required?: boolean;
  }): Promise<ResolvedTenant | null> {
    const slug = options.instituteSlug?.trim().toLowerCase();
    const cleanHost = options.host?.split(':')[0]?.trim().toLowerCase();

    let institute: ResolvedTenant | null = null;

    if (slug) {
      institute = await this.prisma.institute.findFirst({
        where: { slug, deletedAt: null },
        select: { id: true, slug: true, name: true, status: true },
      });
    } else if (cleanHost && cleanHost !== 'localhost' && cleanHost !== '127.0.0.1') {
      const domainRecord = await this.prisma.domain.findUnique({
        where: { hostname: cleanHost },
        select: {
          institute: {
            select: { id: true, slug: true, name: true, status: true, deletedAt: true },
          },
        },
      });
      if (domainRecord?.institute && !domainRecord.institute.deletedAt) {
        institute = {
          id: domainRecord.institute.id,
          slug: domainRecord.institute.slug,
          name: domainRecord.institute.name,
          status: domainRecord.institute.status,
        };
      }
    }

    if (!institute) {
      if (options.required) {
        throw new NotFoundException('Institute not found');
      }
      return null;
    }

    if (
      institute.status === InstituteStatus.SUSPENDED ||
      institute.status === InstituteStatus.CANCELLED
    ) {
      throw new ForbiddenException('This institute account is currently suspended');
    }

    return institute;
  }
}

