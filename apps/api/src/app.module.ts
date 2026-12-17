import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateApiEnv } from '@lms/config';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { CoursesModule } from './courses/courses.module';
import { ExamsLiveModule } from './exams-live/exams-live.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { LoggerModule } from './common/logger/logger.module';
import { RequestContextMiddleware } from './common/middleware/request-context.middleware';
import { HealthModule } from './health/health.module';
import { InstituteAdminModule } from './institute-admin/institute-admin.module';
import { PrismaModule } from './prisma/prisma.module';
import { StudentPortalModule } from './student-portal/student-portal.module';
import { SuperAdminModule } from './super-admin/super-admin.module';
import { TenantResolutionMiddleware } from './tenancy/middleware/tenant-resolution.middleware';
import { TenancyModule } from './tenancy/tenancy.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      validate: (config) => validateApiEnv(config),
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 60,
      },
    ]),
    LoggerModule,
    PrismaModule,
    AuthModule,
    TenancyModule,
    SuperAdminModule,
    InstituteAdminModule,
    StudentPortalModule,
    CoursesModule,
    ExamsLiveModule,
    BillingModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware, TenantResolutionMiddleware).forRoutes('{*path}');
  }
}

