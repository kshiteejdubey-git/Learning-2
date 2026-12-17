import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TenantResolutionMiddleware } from './middleware/tenant-resolution.middleware';
import { TenancyService } from './services/tenancy.service';
import { TenancyController } from './tenancy.controller';

@Module({
  imports: [AuthModule],
  controllers: [TenancyController],
  providers: [TenancyService, TenantResolutionMiddleware],
  exports: [TenancyService, TenantResolutionMiddleware],
})
export class TenancyModule {}

