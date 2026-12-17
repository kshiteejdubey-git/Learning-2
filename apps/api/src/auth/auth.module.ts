import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { RolesGuard } from './guards/roles.guard';
import { TenantGuard } from './guards/tenant.guard';
import { AuthService } from './services/auth.service';
import { TenantResolverService } from './services/tenant-resolver.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    TenantResolverService,
    JwtAuthGuard,
    TenantGuard,
    RolesGuard,
    PermissionsGuard,
  ],
  exports: [
    AuthService,
    TenantResolverService,
    JwtModule,
    JwtAuthGuard,
    TenantGuard,
    RolesGuard,
    PermissionsGuard,
  ],
})
export class AuthModule {}

