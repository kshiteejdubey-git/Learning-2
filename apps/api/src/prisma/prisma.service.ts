import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { TenantContextStore } from '../tenancy/tenant-context.store';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly logger: AppLoggerService) {
    super({
      log:
        process.env.NODE_ENV === 'development'
          ? ['warn', 'error']
          : ['error'],
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL via Prisma', 'PrismaService');
    } catch (error) {
      this.logger.warn(
        `Database connection deferred (PostgreSQL may not be running yet): ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
        'PrismaService',
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Executes a callback inside a PostgreSQL transaction with Row Level Security (RLS)
   * session variables bound to the active tenantId.
   */
  async withTenantContext<T>(
    tenantId: string | null,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: { bypassRls?: boolean },
  ): Promise<T> {
    const bypass = Boolean(options?.bypassRls);
    return this.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId ?? ''}, true)`;
      await tx.$executeRaw`SELECT set_config('app.bypass_rls', ${bypass ? 'true' : 'false'}, true)`;
      return fn(tx);
    });
  }

  /**
   * Runs a database operation using the current AsyncLocalStorage tenant context.
   */
  async runInCurrentTenant<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    const ctx = TenantContextStore.get();
    return this.withTenantContext(ctx?.tenantId ?? null, fn, {
      bypassRls: ctx?.bypassRls ?? false,
    });
  }

  async checkHealth(): Promise<{ status: 'up' | 'down'; latencyMs?: number; error?: string }> {
    const start = Date.now();
    try {
      await this.$queryRaw`SELECT 1`;
      return {
        status: 'up',
        latencyMs: Date.now() - start,
      };
    } catch (error) {
      return {
        status: 'down',
        error: error instanceof Error ? error.message : 'Database unreachable',
      };
    }
  }
}

